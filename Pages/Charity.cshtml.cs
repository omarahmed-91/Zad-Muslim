using System.Security.Claims;
using System.Text.Encodings.Web;
using System.Text.Json;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.RazorPages;
using Microsoft.EntityFrameworkCore;
using ZadMuslim.Data;
using ZadMuslim.Models;

namespace ZadMuslim.Pages
{
    [IgnoreAntiforgeryToken]
    public class CharityModel : PageModel
    {
        private readonly ZadDbContext _db;

        public CharityModel(ZadDbContext db)
        {
            _db = db;
        }

        public string CurrentUserName { get; set; } = "Guest User";
        public string CurrentUserInitial { get; set; } = "Z";

        public async Task OnGetAsync()
        {
            int? userId = await GetCurrentUserIdAsync();
            string? fullName = null;

            if (userId.HasValue)
            {
                fullName = await _db.Users
                    .AsNoTracking()
                    .Where(u => u.UserId == userId.Value)
                    .Select(u => u.FullName)
                    .FirstOrDefaultAsync();
            }

            if (string.IsNullOrWhiteSpace(fullName))
            {
                fullName = User.FindFirstValue(ClaimTypes.Name);
            }

            if (!string.IsNullOrWhiteSpace(fullName))
            {
                CurrentUserName = fullName.Trim();
                CurrentUserInitial = CurrentUserName.Substring(0, 1).ToUpper();
            }
        }

        public class DonateRequest
        {
            public int CampaignId { get; set; }
            public decimal Amount { get; set; }
        }

        private async Task<int?> GetCurrentUserIdAsync()
        {
            var idClaim = User.FindFirstValue(ClaimTypes.NameIdentifier)
                          ?? User.FindFirstValue("UserId")
                          ?? User.FindFirstValue("User_ID")
                          ?? User.FindFirstValue("user_id");

            if (int.TryParse(idClaim, out int parsedId))
                return parsedId;

            var email = User.FindFirstValue(ClaimTypes.Email);
            if (!string.IsNullOrWhiteSpace(email))
            {
                var user = await _db.Users
                    .AsNoTracking()
                    .FirstOrDefaultAsync(u => u.Email == email);
                if (user != null)
                    return user.UserId;
            }

            return null;
        }

        // GET /Charity?handler=Data
        public async Task<IActionResult> OnGetDataAsync()
        {
            var userId = await GetCurrentUserIdAsync();
            if (!userId.HasValue)
                return Unauthorized();

            var categories = await _db.CampaignCategories
                .AsNoTracking()
                .OrderBy(c => c.CategoryId)
                .Select(c => new
                {
                    id = c.CategoryId,
                    name = c.Name,
                    description = c.Description ?? ""
                })
                .ToListAsync();

            var campaigns = await _db.CharityCampaigns
                .AsNoTracking()
                .OrderByDescending(c => c.Status == "Active")
                .ThenBy(c => c.CampaignId)
                .Select(c => new
                {
                    id = c.CampaignId,
                    title = c.Title,
                    description = c.Description ?? "",
                    categoryId = c.CategoryId,
                    categoryName = c.Category.Name,
                    targetAmount = c.TargetAmount,
                    collectedAmount = c.Donations.Sum(d => (decimal?)d.Amount) ?? 0m,
                    status = c.Status,
                    startDate = c.StartDate.ToString("yyyy-MM-dd"),
                    endDate = c.EndDate.ToString("yyyy-MM-dd"),
                    updates = c.CampaignUpdates
                        .OrderByDescending(u => u.PostedAt)
                        .Take(2)
                        .Select(u => new
                        {
                            content = u.Content,
                            postedAt = u.PostedAt.ToString("dd/MM/yyyy")
                        })
                        .ToList()
                })
                .ToListAsync();

            var donations = await _db.Donations
                .AsNoTracking()
                .Where(d => d.UserId == userId.Value)
                .OrderByDescending(d => d.DonationDate)
                .ThenByDescending(d => d.DonationId)
                .Select(d => new
                {
                    id = d.DonationId,
                    campaignId = d.CampaignId,
                    campaignName = d.Campaign.Title,
                    amount = d.Amount,
                    status = d.Status,
                    date = d.DonationDate.ToString("dd/MM/yyyy")
                })
                .ToListAsync();

            var payload = new
            {
                categories,
                campaigns,
                donations,
                stats = new
                {
                    availableCampaigns = campaigns.Count(c => c.status == "Active"),
                    myDonationsCount = donations.Count,
                    totalDonated = donations.Sum(d => d.amount)
                }
            };

            var json = JsonSerializer.Serialize(payload, new JsonSerializerOptions
            {
                Encoder = JavaScriptEncoder.UnsafeRelaxedJsonEscaping
            });

            return Content(json, "application/json; charset=utf-8");
        }

        // POST /Charity?handler=Donate
        public async Task<IActionResult> OnPostDonateAsync([FromBody] DonateRequest? request)
        {
            var userId = await GetCurrentUserIdAsync();
            if (!userId.HasValue)
                return Unauthorized();

            if (request == null || request.CampaignId <= 0)
                return BadRequest();

            if (request.Amount <= 0)
                return BadRequest();

            var campaign = await _db.CharityCampaigns
                .AsNoTracking()
                .FirstOrDefaultAsync(c => c.CampaignId == request.CampaignId);

            if (campaign == null || !string.Equals(campaign.Status, "Active", StringComparison.OrdinalIgnoreCase))
                return BadRequest();

            var donation = new Donation
            {
                UserId = userId.Value,
                CampaignId = campaign.CampaignId,
                Amount = Math.Round(request.Amount, 2),
                Status = "Recorded",
                DonationDate = DateTime.Now
            };

            _db.Donations.Add(donation);
            await _db.SaveChangesAsync();

            return new JsonResult(new
            {
                ok = true,
                donationId = donation.DonationId
            });
        }
    }
}