using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.RazorPages;
using Microsoft.EntityFrameworkCore;
using System.Security.Claims;
using ZadMuslim.Data;
using ZadMuslim.Models;

namespace ZadMuslim.Pages
{
    [IgnoreAntiforgeryToken]
    public class HomeModel : PageModel
    {
        private readonly ZadDbContext _context;

        public HomeModel(ZadDbContext context)
        {
            _context = context;
        }

        // User & KPI Metrics
        public int CurrentUserId { get; set; }
        public string UserName { get; set; } = "Guest";
        public int QuranSessions { get; set; }
        public int CompletedGoals { get; set; }
        public int FavoriteCount { get; set; }
        public decimal TotalDonations { get; set; }
        public int TodayPages { get; set; }
        public int DailyTarget { get; set; }
        public int ReadingProgress { get; set; }

        // Last Quran Reading Position
        public string LastSurahNameArabic { get; set; } = "";
        public string LastSurahNameEnglish { get; set; } = "";
        public int LastPageNum { get; set; }

        // Daily Verse (from QURAN_VERSE, with fallback)
        public string DailyVerseText { get; set; } = "وَتَزَوَّدُوا فَإِنَّ خَيْرَ الزَّادِ التَّقْوَىٰ ۚ وَاتَّقُونِ يَا أُولِي الْأَلْبَابِ";
        public string DailyVerseReference { get; set; } = "سورة البقرة · 197";

        // Daily Suggested Dhikr (from DHIKR)
        public string DailyDhikrText { get; set; } = "سُبْحَانَ اللَّهِ وَبِحَمْدِهِ";
        public string DailyDhikrCategory { get; set; } = "Today's Remembrance";
        public string DailyDhikrSource { get; set; } = "";
        public int DailyDhikrRepeat { get; set; } = 100;

        // Activity & Charts
        public List<ActivityItem> RecentActivities { get; set; } = new();
        public List<int> WeeklySessions { get; set; } = new();
        public List<int> WeeklyCompletedGoals { get; set; } = new();
        public List<string> WeeklyLabels { get; set; } = new();

        public class ActivityItem
        {
            public string Title { get; set; } = "";
            public string Description { get; set; } = "";
            public DateTime Date { get; set; }
        }

        public class AddGoalRequest
        {
            public string Title { get; set; } = "";
            public string? Description { get; set; }
        }

        public class GoalIdRequest
        {
            public int WorshipId { get; set; }
        }

        private async Task<int?> GetCurrentUserIdAsync()
        {
            string? claimUserId =
                User.FindFirstValue(ClaimTypes.NameIdentifier)
                ?? User.FindFirstValue("UserId")
                ?? User.FindFirstValue("User_ID")
                ?? User.FindFirstValue("user_id");

            if (int.TryParse(claimUserId, out int parsedId))
                return parsedId;

            string? email = User.FindFirstValue(ClaimTypes.Email);
            if (!string.IsNullOrWhiteSpace(email))
            {
                return await _context.Users
                    .Where(u => u.Email == email && u.IsActive)
                    .Select(u => (int?)u.UserId)
                    .FirstOrDefaultAsync();
            }

            return null;
        }

        public async Task OnGetAsync()
        {
            DateTime today = DateTime.Today;
            DateOnly todayDate = DateOnly.FromDateTime(today);
            int daySeed = today.DayOfYear;

            // 1) Daily Suggested Dhikr from SQL (dbo.DHIKR)
            var activeDhikrIds = await _context.Dhikrs
                .AsNoTracking()
                .Where(d => d.IsActive)
                .OrderBy(d => d.DhikrId)
                .Select(d => d.DhikrId)
                .ToListAsync();

            if (activeDhikrIds.Count > 0)
            {
                int selectedId = activeDhikrIds[daySeed % activeDhikrIds.Count];
                var dhikr = await _context.Dhikrs
                    .AsNoTracking()
                    .Include(d => d.Category)
                    .FirstOrDefaultAsync(d => d.DhikrId == selectedId);

                if (dhikr != null)
                {
                    DailyDhikrText = dhikr.Text;
                    DailyDhikrCategory = dhikr.Category?.Name ?? "Today's Remembrance";
                    DailyDhikrSource = dhikr.Source ?? "";
                    DailyDhikrRepeat = dhikr.RepeatCount > 0 ? dhikr.RepeatCount : 1;
                }
            }

            // 2) Logged-in user data
            int? userId = await GetCurrentUserIdAsync();
            if (userId == null)
            {
                CurrentUserId = 0;
                UserName = "Guest";
                return;
            }

            CurrentUserId = userId.Value;

            var currentUser = await _context.Users
                .AsNoTracking()
                .FirstOrDefaultAsync(u => u.UserId == userId.Value && u.IsActive);

            if (currentUser == null)
                return;

            UserName = currentUser.FullName;

            // 3) Quran reading sessions
            var sessions = await _context.ReadingSessions
                .AsNoTracking()
                .Where(s => s.UserId == userId.Value)
                .OrderByDescending(s => s.StartAt)
                .ToListAsync();

            QuranSessions = sessions.Count;

            // 4) Last reading position (Surah + Page from SESSION_PAGE & QURAN_CHAPTER)
            var lastPage = await _context.SessionPages
                .AsNoTracking()
                .Where(p => p.Session.UserId == userId.Value)
                .OrderByDescending(p => p.Session.StartAt)
                .ThenByDescending(p => p.PageNum)
                .Select(p => new { p.ChapterNum, p.PageNum })
                .FirstOrDefaultAsync();

            if (lastPage != null)
            {
                LastPageNum = lastPage.PageNum;
                var chapter = await _context.QuranChapters
                    .AsNoTracking()
                    .FirstOrDefaultAsync(c => c.ChapterNum == lastPage.ChapterNum);

                if (chapter != null)
                {
                    LastSurahNameArabic = chapter.NameArabic;
                    LastSurahNameEnglish = chapter.NameEnglish;
                }
            }

            // 5) Completed worship goals
            var userGoals = await _context.WorshipGoals
                .AsNoTracking()
                .Where(g => g.UserId == userId.Value)
                .ToListAsync();

            CompletedGoals = userGoals.Count(g => g.Status == "Completed");

            // 6) Favorite Adhkar count
            FavoriteCount = await _context.Favorites
                .CountAsync(f => f.UserId == userId.Value);

            // 7) Total donations (Recorded)
            TotalDonations = await _context.Donations
                .Where(d => d.UserId == userId.Value)
                .SumAsync(d => (decimal?)d.Amount) ?? 0;

            // 8) Today's Quran pages & daily reading target
            TodayPages = await _context.SessionPages
                .Where(p =>
                    p.Session.UserId == userId.Value &&
                    p.Session.StartAt >= today &&
                    p.Session.StartAt < today.AddDays(1))
                .Select(p => p.PageNum)
                .Distinct()
                .CountAsync();

            int savedTarget = await _context.ReadingGoals
                .Where(g =>
                    g.UserId == userId.Value &&
                    g.StartDate <= todayDate &&
                    (g.EndDate == null || g.EndDate >= todayDate))
                .OrderByDescending(g => g.StartDate)
                .ThenByDescending(g => g.ReadingId)
                .Select(g => g.DailyTarget)
                .FirstOrDefaultAsync();

            // Use user's SQL READING_GOAL if set, otherwise default to 5 pages/day
            DailyTarget = savedTarget > 0 ? savedTarget : 5;

            ReadingProgress = DailyTarget > 0
                ? Math.Min(100, (int)Math.Round((double)TodayPages / DailyTarget * 100))
                : 0;

            // 9) Recent Activities (Quran Sessions + Donations + Completed Goals)
            foreach (var session in sessions.Take(4))
            {
                RecentActivities.Add(new ActivityItem
                {
                    Title = "Quran Reading Session",
                    Description = "You started a Quran reading session.",
                    Date = session.StartAt
                });
            }

            var donations = await _context.Donations
                .AsNoTracking()
                .Include(d => d.Campaign)
                .Where(d => d.UserId == userId.Value)
                .OrderByDescending(d => d.DonationDate)
                .Take(4)
                .Select(d => new ActivityItem
                {
                    Title = "Charity Donation",
                    Description = $"{d.Amount:N2} EGP · {(d.Campaign != null ? d.Campaign.Title : "Campaign")}",
                    Date = d.DonationDate
                })
                .ToListAsync();

            RecentActivities.AddRange(donations);

            foreach (var g in userGoals
                .Where(g => g.Status == "Completed")
                .OrderByDescending(g => g.EndDate ?? g.StartDate)
                .Take(4))
            {
                DateOnly d = g.EndDate ?? g.StartDate;
                RecentActivities.Add(new ActivityItem
                {
                    Title = "Goal Completed",
                    Description = g.Title,
                    Date = d.ToDateTime(TimeOnly.MinValue)
                });
            }

            RecentActivities = RecentActivities
                .OrderByDescending(a => a.Date)
                .Take(6)
                .ToList();

            // 10) Weekly Chart Data (last 7 days: Quran Sessions & Completed Goals)
            for (int i = 6; i >= 0; i--)
            {
                DateTime day = today.AddDays(-i);
                DateOnly dayOnly = DateOnly.FromDateTime(day);

                WeeklyLabels.Add(day.ToString("ddd"));
                WeeklySessions.Add(sessions.Count(s => s.StartAt.Date == day.Date));
                WeeklyCompletedGoals.Add(userGoals.Count(g =>
                    g.Status == "Completed" && (g.EndDate ?? g.StartDate) == dayOnly));
            }
        }

        // ===================================================
        // AJAX HANDLERS — DAILY WORSHIP GOALS (SQL SERVER)
        // ===================================================

        public async Task<IActionResult> OnGetGoalsAsync()
        {
            int? userId = await GetCurrentUserIdAsync();
            if (userId == null) return Unauthorized();

            var goals = await _context.WorshipGoals
                .AsNoTracking()
                .Where(g => g.UserId == userId.Value)
                .OrderBy(g => g.Status == "Completed")
                .ThenByDescending(g => g.WorshipId)
                .Select(g => new
                {
                    worshipId = g.WorshipId,
                    title = g.Title,
                    description = g.Description ?? "",
                    completed = g.Status == "Completed",
                    status = g.Status
                })
                .ToListAsync();

            return new JsonResult(new
            {
                goals,
                completedCount = goals.Count(g => g.completed),
                totalCount = goals.Count
            });
        }

        public async Task<IActionResult> OnPostAddGoalAsync([FromBody] AddGoalRequest? request)
        {
            int? userId = await GetCurrentUserIdAsync();
            if (userId == null) return Unauthorized();

            if (request == null || string.IsNullOrWhiteSpace(request.Title))
                return BadRequest();

            string title = request.Title.Trim();
            if (title.Length > 150) title = title[..150];

            string? description = string.IsNullOrWhiteSpace(request.Description)
                ? "Daily personal goal"
                : request.Description.Trim();

            if (description.Length > 200) description = description[..200];

            var goal = new WorshipGoal
            {
                UserId = userId.Value,
                Title = title,
                Description = description,
                StartDate = DateOnly.FromDateTime(DateTime.Today),
                EndDate = null,
                Status = "In Progress"
            };

            _context.WorshipGoals.Add(goal);
            await _context.SaveChangesAsync();

            return new JsonResult(new
            {
                worshipId = goal.WorshipId,
                title = goal.Title,
                description = goal.Description,
                completed = false,
                status = goal.Status
            });
        }

        public async Task<IActionResult> OnPostToggleGoalAsync([FromBody] GoalIdRequest? request)
        {
            int? userId = await GetCurrentUserIdAsync();
            if (userId == null) return Unauthorized();

            if (request == null || request.WorshipId <= 0)
                return BadRequest();

            var goal = await _context.WorshipGoals
                .FirstOrDefaultAsync(g => g.WorshipId == request.WorshipId && g.UserId == userId.Value);

            if (goal == null) return NotFound();

            if (goal.Status == "Completed")
            {
                goal.Status = "In Progress";
                goal.EndDate = null;
            }
            else
            {
                goal.Status = "Completed";
                goal.EndDate = DateOnly.FromDateTime(DateTime.Today);
            }

            await _context.SaveChangesAsync();

            int completedCount = await _context.WorshipGoals
                .CountAsync(g => g.UserId == userId.Value && g.Status == "Completed");

            return new JsonResult(new
            {
                worshipId = goal.WorshipId,
                completed = goal.Status == "Completed",
                status = goal.Status,
                completedCount
            });
        }

        public async Task<IActionResult> OnPostDeleteGoalAsync([FromBody] GoalIdRequest? request)
        {
            int? userId = await GetCurrentUserIdAsync();
            if (userId == null) return Unauthorized();

            if (request == null || request.WorshipId <= 0)
                return BadRequest();

            var goal = await _context.WorshipGoals
                .FirstOrDefaultAsync(g => g.WorshipId == request.WorshipId && g.UserId == userId.Value);

            if (goal == null) return NotFound();

            _context.WorshipGoals.Remove(goal);
            await _context.SaveChangesAsync();

            int completedCount = await _context.WorshipGoals
                .CountAsync(g => g.UserId == userId.Value && g.Status == "Completed");

            return new JsonResult(new
            {
                deleted = true,
                completedCount
            });
        }
    }
}