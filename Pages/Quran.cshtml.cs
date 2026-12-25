using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.RazorPages;
using Microsoft.EntityFrameworkCore;
using System.Security.Claims;
using ZadMuslim.Data;
using ZadMuslim.Models;

namespace ZadMuslim.Pages
{
    [IgnoreAntiforgeryToken]
    public class QuranModel : PageModel
    {
        private readonly ZadDbContext _context;

        public QuranModel(ZadDbContext context)
        {
            _context = context;
        }

        public int CurrentUserId { get; set; }
        public string CurrentUserName { get; set; } = "Guest User";
        public string CurrentUserInitial { get; set; } = "Z";

        public async Task OnGetAsync()
        {
            int? userId = await GetCurrentUserIdAsync();
            CurrentUserId = userId ?? 0;

            string? fullName = null;
            if (userId.HasValue)
            {
                fullName = await _context.Users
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

        // GET CHAPTERS & VERSES FROM SQL
        public async Task<IActionResult> OnGetChaptersAsync()
        {
            var verseCounts = await _context.QuranVerses
                .AsNoTracking()
                .GroupBy(v => v.ChapterNum)
                .Select(g => new { ChapterNum = g.Key, Count = g.Count() })
                .ToDictionaryAsync(x => x.ChapterNum, x => x.Count);

            var chapters = await _context.QuranChapters
                .AsNoTracking()
                .OrderBy(c => c.ChapterNum)
                .Select(c => new
                {
                    num = c.ChapterNum,
                    ar = c.NameArabic,
                    en = c.NameEnglish,
                    verses = verseCounts.ContainsKey(c.ChapterNum) ? verseCounts[c.ChapterNum] : 0
                })
                .ToListAsync();

            return new JsonResult(chapters);
        }
        //to export verses from SQL
        public async Task<IActionResult> OnGetVersesAsync()
        {
            var verses = await _context.QuranVerses
                .AsNoTracking()
                .OrderBy(v => v.ChapterNum)
                .ThenBy(v => v.VerseNum)
                .Select(v => new
                {
                    v.ChapterNum,
                    v.VerseNum,
                    v.TextArabic,
                    v.PageNum
                })
                .ToListAsync();

            var grouped = verses
                .GroupBy(v => v.ChapterNum)
                .ToDictionary(
                    g => g.Key.ToString(),
                    g => g.Select(v => new
                    {
                        num = v.VerseNum,
                        text = v.TextArabic,
                        page = v.PageNum
                    }).ToList()
                );

            return new JsonResult(grouped);
        }

        // DAILY READING GOAL (SQL SERVER: READING_GOAL)
        public async Task<IActionResult> OnGetGoalAsync()
        {
            int? userId = await GetCurrentUserIdAsync();
            if (userId == null) return Unauthorized();

            DateOnly today = DateOnly.FromDateTime(DateTime.Today);

            int target = await _context.ReadingGoals
                .AsNoTracking()
                .Where(g =>
                    g.UserId == userId.Value &&
                    g.StartDate <= today &&
                    (g.EndDate == null || g.EndDate >= today))
                .OrderByDescending(g => g.StartDate)
                .ThenByDescending(g => g.ReadingId)
                .Select(g => g.DailyTarget)
                .FirstOrDefaultAsync();

            return new JsonResult(new { dailyTarget = target > 0 ? target : 5 });
        }

        public class SaveGoalRequest
        {
            public int DailyTarget { get; set; }
        }
        public async Task<IActionResult> OnPostSaveGoalAsync([FromBody] SaveGoalRequest? request)
        {
            int? userId = await GetCurrentUserIdAsync();
            if (userId == null) return Unauthorized();

            //condition pages
            if (request == null || request.DailyTarget < 1 || request.DailyTarget > 604)
                return BadRequest();

            DateOnly today = DateOnly.FromDateTime(DateTime.Today);

            var existing = await _context.ReadingGoals
                .Where(g =>
                    g.UserId == userId.Value &&
                    g.StartDate <= today &&
                    (g.EndDate == null || g.EndDate >= today))
                .OrderByDescending(g => g.StartDate)
                .ThenByDescending(g => g.ReadingId)
                .FirstOrDefaultAsync();

            //first condition
            if (existing != null)
            {
                existing.DailyTarget = request.DailyTarget;
            }
            //second condition
            else
            {
                _context.ReadingGoals.Add(new ReadingGoal
                {
                    UserId = userId.Value,
                    DailyTarget = request.DailyTarget,
                    StartDate = today,
                    EndDate = null
                });
            }

            await _context.SaveChangesAsync();

            return new JsonResult(new
            {
                saved = true,
                dailyTarget = request.DailyTarget
            });
        }

        // SAVE READING SESSION & PAGES (READING_SESSION,SESSION_PAGE)
        public class SessionPageDto
        {
            public int ChapterNum { get; set; }
            public int PageNum { get; set; }
        }

        public class SaveSessionRequest
        {
            public long? StartTimeMs { get; set; }
            public long? EndTimeMs { get; set; }
            public List<SessionPageDto>? Pages { get; set; }
        }

        public async Task<IActionResult> OnPostSaveSessionAsync([FromBody] SaveSessionRequest? request)
        {
            int? userId = await GetCurrentUserIdAsync();
            if (userId == null) return Unauthorized();

            if (request == null) return BadRequest();

            DateTime startAt = request.StartTimeMs.HasValue
                ? DateTimeOffset.FromUnixTimeMilliseconds(request.StartTimeMs.Value).LocalDateTime
                : DateTime.Now;

            DateTime endAt = request.EndTimeMs.HasValue
                ? DateTimeOffset.FromUnixTimeMilliseconds(request.EndTimeMs.Value).LocalDateTime
                : DateTime.Now;

            if (endAt < startAt) endAt = startAt;

            try
            {
                var session = new ReadingSession
                {
                    UserId = userId.Value,
                    StartAt = startAt,
                    EndAt = endAt
                };

                _context.ReadingSessions.Add(session);
                await _context.SaveChangesAsync();

                // Deduplicate (ChapterNum,PageNum)
                int pagesSaved = 0;
                if (request.Pages != null && request.Pages.Count > 0)
                {
                    var uniquePages = request.Pages
                        .Where(p => p.ChapterNum >= 1 && p.ChapterNum <= 114 && p.PageNum >= 1)
                        .Select(p => new { p.ChapterNum, p.PageNum })
                        .Distinct()
                        .ToList();

                    foreach (var p in uniquePages)
                    {
                        _context.SessionPages.Add(new SessionPage
                        {
                            SessionId = session.SessionId,
                            ChapterNum = p.ChapterNum,
                            PageNum = p.PageNum
                        });
                    }

                    await _context.SaveChangesAsync();
                    pagesSaved = uniquePages.Count;
                }

                return new JsonResult(new
                {
                    saved = true,
                    sessionId = session.SessionId,
                    pagesSaved
                });
            }
            catch (Exception ex)
            {
                string detail = ex.InnerException?.Message ?? ex.Message;
                return new JsonResult(new { saved = false, error = detail }) { StatusCode = 500 };
            }
        }
    }
}