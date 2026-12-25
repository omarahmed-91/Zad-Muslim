using System.Globalization;
using System.Security.Claims;
using System.Text.Json;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.RazorPages;
using Microsoft.EntityFrameworkCore;
using ZadMuslim.Data;
using ZadMuslim.Models;

namespace ZadMuslim.Pages.Admin
{
    public class CharityModel : PageModel
    {
        private readonly ZadDbContext _db;

        public CharityModel(ZadDbContext db)
        {
            _db = db;
        }

        public string AdminName { get; private set; } = "Administrator";
        public string StateJson { get; private set; } = "{}";

        private static readonly string[] AllowedStatuses = { "Pending", "Active", "Completed" };
        private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web);

        // =====================================
        // INPUT MODELS (JSON sent from charity_admin.js)
        // =====================================

        public record CampaignInput(int? Id, string? Name, int CategoryId,
            string? StartDate, string? EndDate, string? Description,
            decimal Goal, string? Status);

        public record DescriptionInput(int Id, string? Description);
        public record CategoryInput(int? Id, string? Name);
        public record IdInput(int Id);

        // =====================================
        // PAGE LOAD
        // =====================================

        public async Task OnGetAsync()
        {
            AdminName = User.FindFirstValue(ClaimTypes.Name) ?? "Administrator";
            StateJson = JsonSerializer.Serialize(await BuildStateAsync(), JsonOptions);
        }

        // =====================================
        // CAMPAIGNS
        // =====================================

        public async Task<IActionResult> OnPostSaveCampaignAsync([FromBody] CampaignInput? input)
        {
            if (input is null) return Fail("Invalid request.");

            var name = (input.Name ?? "").Trim();
            var description = (input.Description ?? "").Trim();
            var status = (input.Status ?? "").Trim();

            if (name.Length == 0 || name.Length > 150)
                return Fail("Campaign name is required (max 150 characters).");

            if (description.Length > 500)
                return Fail("Description cannot exceed 500 characters.");

            if (input.Goal <= 0 || input.Goal > 9_999_999_999.99m)
                return Fail("Target amount must be greater than zero.");

            if (!AllowedStatuses.Contains(status))
                return Fail("Invalid status.");

            if (!TryParseDate(input.StartDate, out var start) ||
                !TryParseDate(input.EndDate, out var end) || end < start)
                return Fail("End Date must be on or after Start Date.");

            if (!await _db.CampaignCategories.AnyAsync(c => c.CategoryId == input.CategoryId))
                return Fail("Please choose a valid category.");

            CharityCampaign campaign;

            if (input.Id is int id)
            {
                var existing = await _db.CharityCampaigns.FindAsync(id);
                if (existing is null) return Fail("Campaign not found.");
                campaign = existing;
            }
            else
            {
                campaign = new CharityCampaign();
                _db.CharityCampaigns.Add(campaign);
            }

            campaign.Title = name;
            campaign.Description = description.Length == 0 ? null : description;
            campaign.TargetAmount = input.Goal;
            campaign.Status = status;
            campaign.StartDate = start;
            campaign.EndDate = end;
            campaign.CategoryId = input.CategoryId;

            return await SaveAndReturnStateAsync();
        }

        public async Task<IActionResult> OnPostSaveDescriptionAsync([FromBody] DescriptionInput? input)
        {
            if (input is null) return Fail("Invalid request.");

            var description = (input.Description ?? "").Trim();
            if (description.Length > 500)
                return Fail("Description cannot exceed 500 characters.");

            var campaign = await _db.CharityCampaigns.FindAsync(input.Id);
            if (campaign is null) return Fail("Campaign not found.");

            campaign.Description = description.Length == 0 ? null : description;

            return await SaveAndReturnStateAsync();
        }

        public async Task<IActionResult> OnPostDeleteCampaignAsync([FromBody] IdInput? input)
        {
            if (input is null) return Fail("Invalid request.");

            var campaign = await _db.CharityCampaigns.FindAsync(input.Id);
            if (campaign is null) return Fail("Campaign not found.");

            if (await _db.Donations.AnyAsync(d => d.CampaignId == input.Id) ||
                await _db.CampaignUpdates.AnyAsync(u => u.CampaignId == input.Id))
            {
                return Fail("This campaign has donations or updates, so it cannot be deleted. " +
                            "Change its status to Completed instead.");
            }

            _db.CharityCampaigns.Remove(campaign);

            return await SaveAndReturnStateAsync();
        }

        // =====================================
        // CATEGORIES
        // =====================================

        public async Task<IActionResult> OnPostSaveCategoryAsync([FromBody] CategoryInput? input)
        {
            if (input is null) return Fail("Invalid request.");

            var name = (input.Name ?? "").Trim();
            if (name.Length == 0 || name.Length > 100)
                return Fail("Category name is required (max 100 characters).");

            // SQL Server's default collation makes this check case-insensitive.
            if (await _db.CampaignCategories.AnyAsync(c => c.Name == name && c.CategoryId != input.Id))
                return Fail("This category already exists.");

            if (input.Id is int id)
            {
                var category = await _db.CampaignCategories.FindAsync(id);
                if (category is null) return Fail("Category not found.");
                category.Name = name;
            }
            else
            {
                _db.CampaignCategories.Add(new CampaignCategory { Name = name });
            }

            return await SaveAndReturnStateAsync();
        }

        public async Task<IActionResult> OnPostDeleteCategoryAsync([FromBody] IdInput? input)
        {
            if (input is null) return Fail("Invalid request.");

            var category = await _db.CampaignCategories.FindAsync(input.Id);
            if (category is null) return Fail("Category not found.");

            if (await _db.CharityCampaigns.AnyAsync(c => c.CategoryId == input.Id))
                return Fail("You cannot delete a category assigned to campaigns. " +
                            "Change those campaigns to another category first.");

            _db.CampaignCategories.Remove(category);

            return await SaveAndReturnStateAsync();
        }

        // =====================================
        // HELPERS
        // =====================================

        private async Task<IActionResult> SaveAndReturnStateAsync()
        {
            try
            {
                await _db.SaveChangesAsync();
            }
            catch (DbUpdateException ex)
            {
                // Shows SQL Server errors, including CHECK / FK / trigger messages.
                return Fail(ex.InnerException?.Message ?? "The change could not be saved.");
            }

            return new JsonResult(new { ok = true, state = await BuildStateAsync() });
        }

        private static JsonResult Fail(string message) =>
            new(new { ok = false, message }) { StatusCode = StatusCodes.Status400BadRequest };

        private static bool TryParseDate(string? value, out DateOnly date) =>
            DateOnly.TryParseExact(value, "yyyy-MM-dd", CultureInfo.InvariantCulture,
                DateTimeStyles.None, out date);

        private async Task<object> BuildStateAsync()
        {
            var categories = await _db.CampaignCategories
                .AsNoTracking()
                .OrderBy(c => c.Name)
                .Select(c => new { id = c.CategoryId, name = c.Name })
                .ToListAsync();

            // "Raised" comes from the vw_CampaignDonationSummary view.
            var raised = await _db.VwCampaignDonationSummaries
                .AsNoTracking()
                .ToDictionaryAsync(v => v.CampaignId, v => v.TotalDonations ?? 0m);

            var campaignRows = await _db.CharityCampaigns
                .AsNoTracking()
                .Include(c => c.Category)
                .OrderBy(c => c.CampaignId)
                .ToListAsync();

            var campaigns = campaignRows.Select(c => new
            {
                id = c.CampaignId,
                name = c.Title,
                categoryId = c.CategoryId,
                category = c.Category.Name,
                startDate = c.StartDate.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture),
                endDate = c.EndDate.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture),
                description = c.Description ?? "",
                raised = raised.GetValueOrDefault(c.CampaignId),
                goal = c.TargetAmount,
                status = c.Status
            }).ToList();

            var donationRows = await _db.Donations
                .AsNoTracking()
                .Include(d => d.User)
                .OrderByDescending(d => d.DonationDate)
                .ThenByDescending(d => d.DonationId)
                .ToListAsync();

            var donations = donationRows.Select(d => new
            {
                id = d.DonationId,
                donor = d.User.FullName,
                email = d.User.Email,
                campaignId = d.CampaignId,
                amount = d.Amount,
                date = d.DonationDate.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture),
                status = d.Status,
                reference = $"DON-{d.DonationId}"
            }).ToList();

            return new { categories, campaigns, donations };
        }
    }
}