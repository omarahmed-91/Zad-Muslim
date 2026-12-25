using System.Net.Mail;
using System.Security.Claims;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.RazorPages;
using Microsoft.EntityFrameworkCore;
using ZadMuslim.Data;
using AppUser = ZadMuslim.Models.User;

namespace ZadMuslim.Services;

// Shared logic for the User profile page and the Admin profile page.
public abstract class ProfilePageBase : PageModel
{
    private const string Scheme = "ZadCookie";
    protected readonly ZadDbContext _db;

    protected ProfilePageBase(ZadDbContext db) => _db = db;

    // ---- Profile form ----
    [BindProperty] public string FullName { get; set; } = "";
    [BindProperty] public string Email { get; set; } = "";

    // ---- Password form ----
    [BindProperty] public string CurrentPassword { get; set; } = "";
    [BindProperty] public string NewPassword { get; set; } = "";
    [BindProperty] public string ConfirmPassword { get; set; } = "";

    // ---- Shown in the view ----
    public string DisplayName { get; set; } = "";
    public string DisplayEmail { get; set; } = "";
    public string Role { get; set; } = "";
    public string Initial => string.IsNullOrWhiteSpace(DisplayName) ? "U" : DisplayName[..1].ToUpper();

    [TempData] public string? SuccessMessage { get; set; }
    public string? ProfileError { get; set; }
    public string? PasswordError { get; set; }

    // Which form posted, so the view can reopen the password section on error
    public bool PasswordSectionOpen { get; set; }

    private int? GetUserId() =>
        int.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out var id) ? id : null;

    private async Task<AppUser?> LoadUserAsync()
    {
        var id = GetUserId();
        if (id == null) return null;
        return await _db.Users.FirstOrDefaultAsync(u => u.UserId == id.Value && u.IsActive);
    }

    private void Fill(AppUser u)
    {
        DisplayName = u.FullName;
        DisplayEmail = u.Email;
        Role = u.Role;
    }

    public async Task<IActionResult> OnGetAsync()
    {
        var user = await LoadUserAsync();
        if (user == null) return await ForceLogoutAsync();

        Fill(user);
        FullName = user.FullName;
        Email = user.Email;
        return Page();
    }

    // POST ?handler=Profile
    public async Task<IActionResult> OnPostProfileAsync()
    {
        var user = await LoadUserAsync();
        if (user == null) return await ForceLogoutAsync();

        var name = (FullName ?? "").Trim();
        var email = (Email ?? "").Trim().ToLower();

        if (name.Length < 2 || name.Length > 100)
            ProfileError = "Full name must be between 2 and 100 characters.";
        else if (email.Length > 150 || !IsValidEmail(email))
            ProfileError = "Please enter a valid email address.";
        else if (await _db.Users.AnyAsync(u => u.UserId != user.UserId && u.Email.ToLower() == email))
            ProfileError = "This email is already used by another account.";

        if (ProfileError != null)
        {
            Fill(user);
            return Page();
        }

        user.FullName = name;
        user.Email = email;
        await _db.SaveChangesAsync();

        await RefreshCookieAsync(user);

        SuccessMessage = "Profile updated successfully.";
        return RedirectToPage();
    }

    // POST ?handler=Password
    public async Task<IActionResult> OnPostPasswordAsync()
    {
        var user = await LoadUserAsync();
        if (user == null) return await ForceLogoutAsync();

        PasswordSectionOpen = true;

        if (!PasswordService.Verify(CurrentPassword ?? "", user.PasswordHash))
            PasswordError = "Current password is incorrect.";
        else if ((NewPassword ?? "").Length < 8)
            PasswordError = "New password must be at least 8 characters.";
        else if (NewPassword != ConfirmPassword)
            PasswordError = "New password and confirmation do not match.";
        else if (NewPassword == CurrentPassword)
            PasswordError = "New password must be different from the current one.";

        if (PasswordError != null)
        {
            Fill(user);
            FullName = user.FullName;
            Email = user.Email;
            return Page();
        }

        user.PasswordHash = PasswordService.Hash(NewPassword!);
        await _db.SaveChangesAsync();

        SuccessMessage = "Password changed successfully.";
        return RedirectToPage();
    }

    // Name/email live in the cookie claims, so rebuild the cookie after an update.
    private async Task RefreshCookieAsync(AppUser user)
    {
        var current = await HttpContext.AuthenticateAsync(Scheme);

        var claims = new List<Claim>
        {
            new(ClaimTypes.NameIdentifier, user.UserId.ToString()),
            new(ClaimTypes.Name, user.FullName),
            new(ClaimTypes.Email, user.Email),
            new(ClaimTypes.Role, user.Role)
        };

        var principal = new ClaimsPrincipal(new ClaimsIdentity(claims, Scheme));
        await HttpContext.SignInAsync(Scheme, principal, current.Properties);
    }

    private async Task<IActionResult> ForceLogoutAsync()
    {
        await HttpContext.SignOutAsync(Scheme);
        return RedirectToPage("/Index");
    }

    private static bool IsValidEmail(string email)
    {
        try { return new MailAddress(email).Address == email; }
        catch { return false; }
    }
}