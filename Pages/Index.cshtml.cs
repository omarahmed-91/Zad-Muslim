
using System.Security.Claims;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.RazorPages;
using Microsoft.EntityFrameworkCore;
using ZadMuslim.Data;
using ZadMuslim.Services;

namespace ZadMuslim.Pages;

public class IndexModel : PageModel
{
    private readonly ZadDbContext _db;

    public IndexModel(ZadDbContext db)
    {
        _db = db;
    }

    [BindProperty]
    public string Email { get; set; } = "";

    [BindProperty]
    public string Password { get; set; } = "";

    [BindProperty]
    public bool RememberMe { get; set; }

    public string? ErrorMessage { get; set; }

    public IActionResult OnGet()
    {
        if (User.Identity?.IsAuthenticated == true)
        {
            return RedirectToPage(
                User.IsInRole("Admin")
                    ? "/Admin/Dashboard"
                    : "/Home"
            );
        }

        return Page();
    }

    public async Task<IActionResult> OnPostAsync()
    {
        var email = (Email ?? "").Trim().ToLower();

        var user = await _db.Users.FirstOrDefaultAsync(
            u => u.Email.ToLower() == email
        );

        if (user == null ||
            !PasswordService.Verify(Password ?? "", user.PasswordHash))
        {
            ErrorMessage = "Invalid email or password.";
            return Page();
        }

        if (!user.IsActive)
        {
            ErrorMessage = "This account is disabled.";
            return Page();
        }

        var claims = new List<Claim>
        {
            new Claim(
                ClaimTypes.NameIdentifier,
                user.UserId.ToString()
            ),

            new Claim(
                ClaimTypes.Name,
                user.FullName
            ),

            new Claim(
                ClaimTypes.Email,
                user.Email
            ),

            new Claim(
                ClaimTypes.Role,
                user.Role
            )
        };

        var identity = new ClaimsIdentity(
            claims,
            "ZadCookie"
        );

        var principal = new ClaimsPrincipal(identity);

        var authProperties = new AuthenticationProperties
        {
            IsPersistent = RememberMe,

            ExpiresUtc = RememberMe
                ? DateTimeOffset.UtcNow.AddDays(30)
                : null,

            AllowRefresh = true
        };

        await HttpContext.SignInAsync(
            "ZadCookie",
            principal,
            authProperties
        );

        return RedirectToPage(
            user.Role == "Admin"
                ? "/Admin/Dashboard"
                : "/Home"
        );
    }
}
