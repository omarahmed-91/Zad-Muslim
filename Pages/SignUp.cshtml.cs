using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.RazorPages;
using Microsoft.EntityFrameworkCore;
using ZadMuslim.Data;
using ZadMuslim.Models;
using ZadMuslim.Services;

namespace ZadMuslim.Pages;

public class SignUpModel : PageModel
{
    private readonly ZadDbContext _db;

    public SignUpModel(ZadDbContext db)
    {
        _db = db;
    }

    [BindProperty] public string FullName { get; set; } = "";
    [BindProperty] public string Email { get; set; } = "";
    [BindProperty] public string Password { get; set; } = "";
    [BindProperty] public string ConfirmPassword { get; set; } = "";

    public string? ErrorMessage { get; set; }

    public void OnGet() { }

    public async Task<IActionResult> OnPostAsync()
    {
        var name = (FullName ?? "").Trim();
        var email = (Email ?? "").Trim().ToLower();
        var password = Password ?? "";

        if (name.Length == 0 || email.Length == 0)
        {
            ErrorMessage = "Please fill in all fields.";
            return Page();
        }

        if (password.Length < 8)
        {
            ErrorMessage = "Password must be at least 8 characters.";
            return Page();
        }

        if (password != ConfirmPassword)
        {
            ErrorMessage = "Passwords do not match.";
            return Page();
        }

        if (await _db.Users.AnyAsync(u => u.Email.ToLower() == email))
        {
            ErrorMessage = "This email is already registered.";
            return Page();
        }

        var user = new User
        {
            FullName = name,
            Email = email,
            Role = "User",
            IsActive = true,
            PasswordHash = PasswordService.Hash(password)
        };

        _db.Users.Add(user);
        await _db.SaveChangesAsync();

        return RedirectToPage("/Index");
    }
}