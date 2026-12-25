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
    public class AdhkarModel : PageModel
    {
        private readonly ZadDbContext _db;

        public AdhkarModel(ZadDbContext db)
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

        // GET /Adhkar?handler=Categories
        public async Task<IActionResult> OnGetCategoriesAsync()
        {
            var categories = await _db.ContentCategories
                .AsNoTracking()
                .OrderBy(c => c.CategoryId)
                .Select(c => new
                {
                    id = c.CategoryId,
                    name = c.Name,
                    description = c.Description ?? "",
                    count = c.Dhikrs.Count(d => d.IsActive)
                })
                .ToListAsync();

            var json = JsonSerializer.Serialize(categories, new JsonSerializerOptions
            {
                Encoder = JavaScriptEncoder.UnsafeRelaxedJsonEscaping
            });

            return Content(json, "application/json; charset=utf-8");
        }

        // GET Adhkar
        public async Task<IActionResult> OnGetAdhkarAsync(int? categoryId)
        {
            var query = _db.Dhikrs
                .AsNoTracking()
                .Where(d => d.IsActive);

            //condition to get adhkar category
            if (categoryId.HasValue)
            {
                query = query.Where(d => d.CategoryId == categoryId.Value);
            }

            var items = await query
                .OrderBy(d => d.CategoryId)
                .ThenBy(d => d.DhikrId)
                .Select(d => new
                {
                    id = d.DhikrId,
                    categoryId = d.CategoryId,
                    categoryName = d.Category.Name,
                    text = d.Text,
                    source = d.Source ?? "",
                    repeatCount = d.RepeatCount
                })
                .ToListAsync();

            var json = JsonSerializer.Serialize(items, new JsonSerializerOptions
            {
                Encoder = JavaScriptEncoder.UnsafeRelaxedJsonEscaping
            });

            return Content(json, "application/json; charset=utf-8");
        }

        // GET /Adhkar?handler=Favorites
        public async Task<IActionResult> OnGetFavoritesAsync()
        {
            var userId = await GetCurrentUserIdAsync();
            if (!userId.HasValue)
                return Unauthorized();

            var favIds = await _db.Favorites
                .AsNoTracking()
                .Where(f => f.UserId == userId.Value && f.Dhikr.IsActive)
                .Select(f => f.DhikrId)
                .ToListAsync();

            return new JsonResult(favIds);
        }

        // POST FAV or delete
        public async Task<IActionResult> OnPostToggleFavoriteAsync(int dhikrId)
        {
            var userId = await GetCurrentUserIdAsync();
            if (!userId.HasValue)
                return Unauthorized();

            var existsDhikr = await _db.Dhikrs
                .AsNoTracking()
                .AnyAsync(d => d.DhikrId == dhikrId && d.IsActive);
            if (!existsDhikr)
                return NotFound();

            var existing = await _db.Favorites
                .FirstOrDefaultAsync(f => f.UserId == userId.Value && f.DhikrId == dhikrId);

            bool isFavorite;

            //first condition
            if (existing != null)
            {
                _db.Favorites.Remove(existing);
                isFavorite = false;
            }
            //second
            else
            {
                _db.Favorites.Add(new Favorite
                {
                    UserId = userId.Value,
                    DhikrId = dhikrId
                });
                isFavorite = true;
            }

            await _db.SaveChangesAsync();
            return new JsonResult(new
            {
                dhikrId,
                isFavorite
            });
        }
    }
}