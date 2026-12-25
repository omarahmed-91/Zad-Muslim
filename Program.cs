using System.Text.Json;
using Microsoft.AspNetCore.Authentication;
using Microsoft.EntityFrameworkCore;
using ZadMuslim.Data;

var builder = WebApplication.CreateBuilder(args);

// gzip the Quran verses response
builder.Services.AddResponseCompression();

builder.Services.AddDbContext<ZadDbContext>(options =>
    options.UseSqlServer(
        builder.Configuration.GetConnectionString("DefaultConnection")
    )
);

builder.Services.AddAuthentication("ZadCookie")
    .AddCookie("ZadCookie", options =>
    {
        options.LoginPath = "/";
        options.AccessDeniedPath = "/AccessDenied";
        // Maximum authentication ticket lifetime
        options.ExpireTimeSpan = TimeSpan.FromDays(30);

        // Extend the expiration when the user is active
        options.SlidingExpiration = true;

        options.Cookie.Name = "ZadMuslim.Auth";
        options.Cookie.HttpOnly = true;
        options.Cookie.SameSite = SameSiteMode.Lax;
    });

builder.Services.AddAuthorization(options =>
{
    options.AddPolicy("AdminOnly", policy =>
        policy.RequireRole("Admin")
    );
});

builder.Services.AddRazorPages(options =>
{
    options.Conventions.AuthorizeFolder("/");

    options.Conventions.AllowAnonymousToPage("/Index");
    options.Conventions.AllowAnonymousToPage("/SignUp");
    options.Conventions.AllowAnonymousToPage("/AccessDenied");
    options.Conventions.AllowAnonymousToPage("/Error");

    options.Conventions.AuthorizeFolder("/Admin", "AdminOnly");

    // Allow both /Admin/AdminCharity and /Admin/Charity to open the same page
    options.Conventions.AddPageRoute("/Admin/AdminCharity", "Admin/Charity");

    // Allow both /Admin/ProfileAdmin and /Admin/Profile to open the same page
    options.Conventions.AddPageRoute("/Admin/ProfileAdmin", "Admin/Profile");
});

var app = builder.Build();

// Fill Page_Num once if any verse still has NULL
using (var scope = app.Services.CreateScope())
{
    var db = scope.ServiceProvider.GetRequiredService<ZadDbContext>();

    if (await db.QuranVerses.AnyAsync(v => v.PageNum == null))
    {
        using var http = new HttpClient();
        var json = await http.GetStringAsync("https://api.alquran.cloud/v1/quran/quran-uthmani");

        using var doc = JsonDocument.Parse(json);
        var surahs = doc.RootElement.GetProperty("data").GetProperty("surahs");

        var pageMap = new Dictionary<(int Chapter, int Verse), int>();

        foreach (var surah in surahs.EnumerateArray())
        {
            int chapterNum = surah.GetProperty("number").GetInt32();

            foreach (var ayah in surah.GetProperty("ayahs").EnumerateArray())
            {
                int verseNum = ayah.GetProperty("numberInSurah").GetInt32();
                int pageNum = ayah.GetProperty("page").GetInt32();
                pageMap[(chapterNum, verseNum)] = pageNum;
            }
        }

        var verses = await db.QuranVerses.ToListAsync();
        foreach (var v in verses)
        {
            if (pageMap.TryGetValue((v.ChapterNum, v.VerseNum), out int pageNum))
            {
                v.PageNum = pageNum;
            }
        }

        await db.SaveChangesAsync();
        Console.WriteLine($"Done! Updated Page_Num for {verses.Count} verses.");
    }
}

if (!app.Environment.IsDevelopment())
{
    app.UseExceptionHandler("/Error");
    app.UseHsts();
}

app.UseHttpsRedirection();
app.UseResponseCompression();
app.UseStaticFiles();
app.UseRouting();
app.UseAuthentication();
app.UseAuthorization();
app.MapRazorPages();
app.Run();