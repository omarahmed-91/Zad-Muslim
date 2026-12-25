using Microsoft.AspNetCore.Mvc.RazorPages;

using Microsoft.EntityFrameworkCore;

using ZadMuslim.Data;



namespace ZadMuslim.Pages.Admin

{

    public class DashboardModel : PageModel

    {

        private readonly ZadDbContext _context;



        public DashboardModel(ZadDbContext context)

        {

            _context = context;

        }



        // Overview Statistics

        public int TotalUsers { get; set; }

        public int TotalCampaigns { get; set; }

        public decimal TotalDonations { get; set; }

        public int TotalAdhkar { get; set; }

        public int TotalChapters { get; set; }

        public int TotalVerses { get; set; }



        // Worship Goals Statistics

        public int CompletedGoals { get; set; }

        public int InProgressGoals { get; set; }

        public int PendingGoals { get; set; }

        public double CompletionRate { get; set; }



        // Recent Activities

        public List<ActivityItem> RecentActivities { get; set; } = new();



        // Monthly Donations Bar Chart (Last 6 months)

        public List<MonthlyBar> MonthlyAnalytics { get; set; } = new();



        public class ActivityItem

        {

            public string TypeClass { get; set; } = "user-activity";

            public string Icon { get; set; } = "♙";

            public string Title { get; set; } = "";

            public string Description { get; set; } = "";

            public string TimeLabel { get; set; } = "";

            public DateTime SortDate { get; set; }

        }



        public class MonthlyBar

        {

            public string Month { get; set; } = "";

            public decimal DonationsAmount { get; set; }

            public int HeightPercent { get; set; }

        }



        public async Task OnGetAsync()

        {

            // 1) Overview Statistics from SQL Server

            TotalUsers = await _context.Users.CountAsync();

            TotalCampaigns = await _context.CharityCampaigns.CountAsync();

            TotalDonations = await _context.Donations.SumAsync(d => (decimal?)d.Amount) ?? 0m;

            TotalAdhkar = await _context.Dhikrs.CountAsync(d => d.IsActive);

            TotalChapters = await _context.QuranChapters.CountAsync();

            TotalVerses = await _context.QuranVerses.CountAsync();



            // 2) Worship Goals Statistics

            var goalStatuses = await _context.WorshipGoals

                .AsNoTracking()

                .GroupBy(g => g.Status)

                .Select(g => new { Status = g.Key, Count = g.Count() })

                .ToListAsync();



            CompletedGoals = goalStatuses

                .Where(x => string.Equals(x.Status, "Completed", StringComparison.OrdinalIgnoreCase))

                .Sum(x => x.Count);



            InProgressGoals = goalStatuses

                .Where(x => string.Equals(x.Status, "In Progress", StringComparison.OrdinalIgnoreCase))

                .Sum(x => x.Count);



            PendingGoals = goalStatuses

                .Where(x => string.Equals(x.Status, "Pending", StringComparison.OrdinalIgnoreCase))

                .Sum(x => x.Count);



            int totalGoals = CompletedGoals + InProgressGoals + PendingGoals;

            CompletionRate = totalGoals > 0

                ? Math.Round((double)CompletedGoals / totalGoals * 100.0, 1)

                : 0.0;



            // 3) Monthly Donations Analytics (last 6 months)

            DateTime now = DateTime.Today;

            DateTime sixMonthsAgo = new DateTime(now.Year, now.Month, 1).AddMonths(-5);



            var donationsLast6Months = await _context.Donations

                .AsNoTracking()

                .Where(d => d.DonationDate >= sixMonthsAgo)

                .Select(d => new { d.DonationDate, d.Amount })

                .ToListAsync();



            var rawBars = new List<(string Label, decimal Total)>();

            for (int i = 5; i >= 0; i--)

            {

                DateTime m = new DateTime(now.Year, now.Month, 1).AddMonths(-i);

                decimal sum = donationsLast6Months

                    .Where(d => d.DonationDate.Year == m.Year && d.DonationDate.Month == m.Month)

                    .Sum(d => d.Amount);

                rawBars.Add((m.ToString("MMM"), sum));

            }



            decimal maxVal = rawBars.Count > 0 ? rawBars.Max(x => x.Total) : 0m;

            foreach (var b in rawBars)

            {

                int pct = maxVal > 0

                    ? Math.Max(b.Total > 0 ? 8 : 2, (int)Math.Round(b.Total / maxVal * 92m))

                    : 2;



                MonthlyAnalytics.Add(new MonthlyBar

                {

                    Month = b.Label,

                    DonationsAmount = b.Total,

                    HeightPercent = pct

                });

            }



            // 4) Recent Activities from SQL Server

            var latestDonations = await _context.Donations

                .AsNoTracking()

                .Include(d => d.User)

                .Include(d => d.Campaign)

                .OrderByDescending(d => d.DonationDate)

                .Take(3)

                .ToListAsync();



            foreach (var d in latestDonations)

            {

                RecentActivities.Add(new ActivityItem

                {

                    TypeClass = "donation-activity",

                    Icon = "♡",

                    Title = "New Donation",

                    Description = $"{d.User?.FullName ?? "User"} donated {d.Amount:N2} EGP to {d.Campaign?.Title ?? "Campaign"}",

                    TimeLabel = FormatTimeLabel(d.DonationDate),

                    SortDate = d.DonationDate

                });

            }



            var latestUsers = await _context.Users

                .AsNoTracking()

                .OrderByDescending(u => u.UserId)

                .Take(2)

                .ToListAsync();



            foreach (var u in latestUsers)

            {

                RecentActivities.Add(new ActivityItem

                {

                    TypeClass = "user-activity",

                    Icon = "♙",

                    Title = u.Role == "Admin" ? "Admin Account" : "Registered User",

                    Description = $"{u.FullName} ({u.Email})",

                    TimeLabel = u.IsActive ? "Active" : "Inactive",

                    SortDate = DateTime.MinValue.AddDays(1)

                });

            }



            var latestCompletedGoals = await _context.WorshipGoals

                .AsNoTracking()

                .Include(g => g.User)

                .Where(g => g.Status == "Completed")

                .OrderByDescending(g => g.EndDate ?? g.StartDate)

                .Take(2)

                .ToListAsync();



            foreach (var g in latestCompletedGoals)

            {

                DateTime dt = (g.EndDate ?? g.StartDate).ToDateTime(TimeOnly.MinValue);

                RecentActivities.Add(new ActivityItem

                {

                    TypeClass = "goal-activity",

                    Icon = "✓",

                    Title = "Worship Goal Completed",

                    Description = $"{g.User?.FullName ?? "User"}: {g.Title}",

                    TimeLabel = FormatTimeLabel(dt),

                    SortDate = dt

                });

            }



            RecentActivities = RecentActivities

                .OrderByDescending(a => a.SortDate)

                .Take(5)

                .ToList();

        }



        private static string FormatTimeLabel(DateTime dt)

        {

            if (dt.Date == DateTime.Today) return "Today";

            if (dt.Date == DateTime.Today.AddDays(-1)) return "Yesterday";

            return dt.ToString("dd MMM");

        }

    }

}

