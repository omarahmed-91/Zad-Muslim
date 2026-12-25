using System.Net.Mail;

using Microsoft.AspNetCore.Mvc;

using Microsoft.AspNetCore.Mvc.RazorPages;

using Microsoft.EntityFrameworkCore;

using ZadMuslim.Data;

using ZadMuslim.Models;

using ZadMuslim.Services;



namespace ZadMuslim.Pages.Admin

{

    [IgnoreAntiforgeryToken]

    public class UsersModel : PageModel

    {

        private readonly ZadDbContext _context;



        public UsersModel(ZadDbContext context)

        {

            _context = context;

        }



        public List<UserRowDto> InitialUsers { get; set; } = new();

        public int TotalUsers { get; set; }

        public int ActiveUsers { get; set; }

        public int InactiveUsers { get; set; }

        public int AdminUsers { get; set; }



        public class UserRowDto

        {

            public int id { get; set; }

            public string name { get; set; } = "";

            public string email { get; set; } = "";

            public string role { get; set; } = "User";

            public string status { get; set; } = "Active";

        }



        public class UpdateUserRequest

        {

            public int UserId { get; set; }

            public string FullName { get; set; } = "";

            public string Email { get; set; } = "";

            public string Role { get; set; } = "User";

            public string Status { get; set; } = "Active";

        }



        public class ToggleStatusRequest

        {

            public int UserId { get; set; }

        }



        public class CreateAdminRequest

        {

            public string FullName { get; set; } = "";

            public string Email { get; set; } = "";

            public string Password { get; set; } = "";

            public string ConfirmPassword { get; set; } = "";

        }



        private static bool IsValidEmail(string email)

        {

            try

            {

                var addr = new MailAddress(email);

                return addr.Address.Equals(email, StringComparison.OrdinalIgnoreCase);

            }

            catch

            {

                return false;

            }

        }



        private async Task<List<UserRowDto>> FetchUsersAsync()

        {

            return await _context.Users

                .AsNoTracking()

                .OrderBy(u => u.UserId)

                .Select(u => new UserRowDto

                {

                    id = u.UserId,

                    name = u.FullName,

                    email = u.Email,

                    role = u.Role,

                    status = u.IsActive ? "Active" : "Inactive"

                })

                .ToListAsync();

        }



        // Loads all users directly from SQL Server on page load (instant, zero fetch failure)

        public async Task OnGetAsync()

        {

            InitialUsers = await FetchUsersAsync();

            TotalUsers = InitialUsers.Count;

            ActiveUsers = InitialUsers.Count(u => u.status == "Active");

            InactiveUsers = InitialUsers.Count(u => u.status == "Inactive");

            AdminUsers = InitialUsers.Count(u => u.role == "Admin");

        }



        // GET /Admin/Users?handler=Users

        public async Task<IActionResult> OnGetUsersAsync()

        {

            var users = await FetchUsersAsync();

            var stats = new

            {

                total = users.Count,

                active = users.Count(u => u.status == "Active"),

                inactive = users.Count(u => u.status == "Inactive"),

                admins = users.Count(u => u.role == "Admin")

            };



            return new JsonResult(new { users, stats });

        }



        // POST /Admin/Users?handler=UpdateUser

        public async Task<IActionResult> OnPostUpdateUserAsync([FromBody] UpdateUserRequest? request)

        {

            if (request == null || request.UserId <= 0)

                return new JsonResult(new { error = "Invalid request." }) { StatusCode = 400 };



            string name = (request.FullName ?? "").Trim();

            string email = (request.Email ?? "").Trim().ToLowerInvariant();

            string role = request.Role == "Admin" ? "Admin" : "User";

            bool isActive = !string.Equals(request.Status, "Inactive", StringComparison.OrdinalIgnoreCase);



            if (name.Length < 2 || name.Length > 100)

                return new JsonResult(new { error = "Full name must be between 2 and 100 characters." }) { StatusCode = 400 };



            if (email.Length > 150 || !IsValidEmail(email))

                return new JsonResult(new { error = "Please enter a valid email address." }) { StatusCode = 400 };



            var user = await _context.Users.FirstOrDefaultAsync(u => u.UserId == request.UserId);

            if (user == null)

                return NotFound();



            bool emailExists = await _context.Users

                .AnyAsync(u => u.UserId != user.UserId && u.Email.ToLower() == email);



            if (emailExists)

                return new JsonResult(new { error = "This email is already registered." }) { StatusCode = 409 };



            user.FullName = name;

            user.Email = email;

            user.Role = role;

            user.IsActive = isActive;



            await _context.SaveChangesAsync();



            return new JsonResult(new

            {

                updated = true,

                user = new UserRowDto

                {

                    id = user.UserId,

                    name = user.FullName,

                    email = user.Email,

                    role = user.Role,

                    status = user.IsActive ? "Active" : "Inactive"

                }

            });

        }



        // POST /Admin/Users?handler=ToggleStatus

        public async Task<IActionResult> OnPostToggleStatusAsync([FromBody] ToggleStatusRequest? request)

        {

            if (request == null || request.UserId <= 0)

                return new JsonResult(new { error = "Invalid user ID." }) { StatusCode = 400 };



            var user = await _context.Users.FirstOrDefaultAsync(u => u.UserId == request.UserId);

            if (user == null)

                return NotFound();



            user.IsActive = !user.IsActive;

            await _context.SaveChangesAsync();



            return new JsonResult(new

            {

                updated = true,

                id = user.UserId,

                status = user.IsActive ? "Active" : "Inactive"

            });

        }



        // POST /Admin/Users?handler=CreateAdmin

        public async Task<IActionResult> OnPostCreateAdminAsync([FromBody] CreateAdminRequest? request)

        {

            if (request == null)

                return new JsonResult(new { error = "Invalid request." }) { StatusCode = 400 };



            string name = (request.FullName ?? "").Trim();

            string email = (request.Email ?? "").Trim().ToLowerInvariant();

            string password = request.Password ?? "";

            string confirm = request.ConfirmPassword ?? "";



            if (name.Length < 2 || name.Length > 100)

                return new JsonResult(new { error = "Full name must be between 2 and 100 characters." }) { StatusCode = 400 };



            if (email.Length > 150 || !IsValidEmail(email))

                return new JsonResult(new { error = "Please enter a valid email address." }) { StatusCode = 400 };



            if (password.Length < 8)

                return new JsonResult(new { error = "Password must be at least 8 characters." }) { StatusCode = 400 };



            if (password != confirm)

                return new JsonResult(new { error = "Passwords do not match." }) { StatusCode = 400 };



            bool emailExists = await _context.Users.AnyAsync(u => u.Email.ToLower() == email);

            if (emailExists)

                return new JsonResult(new { error = "This email is already registered." }) { StatusCode = 409 };



            var admin = new User

            {

                FullName = name,

                Email = email,

                PasswordHash = PasswordService.Hash(password),

                Role = "Admin",

                IsActive = true

            };



            _context.Users.Add(admin);

            await _context.SaveChangesAsync();



            return new JsonResult(new

            {

                created = true,

                user = new UserRowDto

                {

                    id = admin.UserId,

                    name = admin.FullName,

                    email = admin.Email,

                    role = admin.Role,

                    status = "Active"

                }

            });

        }

    }

}

