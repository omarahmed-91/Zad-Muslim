using System;
using System.Collections.Generic;
using Microsoft.EntityFrameworkCore;
using ZadMuslim.Models;

namespace ZadMuslim.Data;

public partial class ZadDbContext : DbContext
{
    public ZadDbContext()
    {
    }

    public ZadDbContext(DbContextOptions<ZadDbContext> options)
        : base(options)
    {
    }
    public virtual DbSet<CampaignCategory> CampaignCategories { get; set; }
    public virtual DbSet<CampaignUpdate> CampaignUpdates { get; set; }

    public virtual DbSet<CharityCampaign> CharityCampaigns { get; set; }

    public virtual DbSet<ContentCategory> ContentCategories { get; set; }

    public virtual DbSet<Dhikr> Dhikrs { get; set; }

    public virtual DbSet<Donation> Donations { get; set; }

    public virtual DbSet<Favorite> Favorites { get; set; }

    public virtual DbSet<QuranChapter> QuranChapters { get; set; }

    public virtual DbSet<QuranVerse> QuranVerses { get; set; }

    public virtual DbSet<ReadingGoal> ReadingGoals { get; set; }

    public virtual DbSet<ReadingSession> ReadingSessions { get; set; }

    public virtual DbSet<SessionPage> SessionPages { get; set; }

    public virtual DbSet<User> Users { get; set; }

    public virtual DbSet<UserProgress> UserProgresses { get; set; }

    public virtual DbSet<VwCampaignDonationSummary> VwCampaignDonationSummaries { get; set; }

    public virtual DbSet<VwDhikrWithCategory> VwDhikrWithCategories { get; set; }

    public virtual DbSet<VwQuranChapterVerse> VwQuranChapterVerses { get; set; }

    public virtual DbSet<VwUserFavorite> VwUserFavorites { get; set; }

    public virtual DbSet<WorshipGoal> WorshipGoals { get; set; }

    protected override void OnConfiguring(DbContextOptionsBuilder optionsBuilder)
        => optionsBuilder.UseSqlServer("Name=ConnectionStrings:DefaultConnection");

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<CampaignCategory>(entity =>
        {
            entity.HasKey(e => e.CategoryId).HasName("PK__CAMPAIGN__6DB38D4EAD897C19");

            entity.ToTable("CAMPAIGN_CATEGORY");

            entity.Property(e => e.CategoryId).HasColumnName("Category_ID");
            entity.Property(e => e.Description).HasMaxLength(300);
            entity.Property(e => e.Name).HasMaxLength(100);
        });

        modelBuilder.Entity<CampaignUpdate>(entity =>
        {
            entity.HasKey(e => e.UpdateId).HasName("PK__CAMPAIGN__C1165584E8FDE490");

            entity.ToTable("CAMPAIGN_UPDATE", tb => tb.HasTrigger("trg_CampaignUpdate_ActiveCampaignOnly"));

            entity.Property(e => e.UpdateId).HasColumnName("Update_ID");
            entity.Property(e => e.CampaignId).HasColumnName("Campaign_ID");
            entity.Property(e => e.Content).HasMaxLength(1000);
            entity.Property(e => e.PostedAt)
                .HasDefaultValueSql("(sysdatetime())")
                .HasColumnName("Posted_At");

            entity.HasOne(d => d.Campaign).WithMany(p => p.CampaignUpdates)
                .HasForeignKey(d => d.CampaignId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK_Update_Campaign");

            entity.HasOne(d => d.PostedByNavigation).WithMany(p => p.CampaignUpdates)
                .HasForeignKey(d => d.PostedBy)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK_Update_User");
        });

        modelBuilder.Entity<CharityCampaign>(entity =>
        {
            entity.HasKey(e => e.CampaignId).HasName("PK__CHARITY___E3C4444B44B08134");

            entity.ToTable("CHARITY_CAMPAIGN");

            entity.Property(e => e.CampaignId).HasColumnName("Campaign_ID");
            entity.Property(e => e.CategoryId).HasColumnName("Category_ID");
            entity.Property(e => e.Description).HasMaxLength(500);
            entity.Property(e => e.EndDate).HasColumnName("End_Date");
            entity.Property(e => e.StartDate).HasColumnName("Start_Date");
            entity.Property(e => e.Status)
                .HasMaxLength(15)
                .IsUnicode(false)
                .HasDefaultValue("Pending");
            entity.Property(e => e.TargetAmount)
                .HasColumnType("decimal(12, 2)")
                .HasColumnName("Target_Amount");
            entity.Property(e => e.Title).HasMaxLength(150);

            entity.HasOne(d => d.Category).WithMany(p => p.CharityCampaigns)
                .HasForeignKey(d => d.CategoryId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK_Campaign_Category");
        });

        modelBuilder.Entity<ContentCategory>(entity =>
        {
            entity.HasKey(e => e.CategoryId).HasName("PK__CONTENT___6DB38D4EC15C2272");

            entity.ToTable("CONTENT_CATEGORY");

            entity.Property(e => e.CategoryId).HasColumnName("Category_ID");
            entity.Property(e => e.Description).HasMaxLength(300);
            entity.Property(e => e.Name).HasMaxLength(100);
        });

        modelBuilder.Entity<Dhikr>(entity =>
        {
            entity.HasKey(e => e.DhikrId).HasName("PK__DHIKR__F09750D00F4854A8");

            entity.ToTable("DHIKR");

            entity.Property(e => e.DhikrId).HasColumnName("Dhikr_ID");
            entity.Property(e => e.CategoryId).HasColumnName("Category_ID");
            entity.Property(e => e.IsActive)
                .HasDefaultValue(true)
                .HasColumnName("Is_Active");
            entity.Property(e => e.RepeatCount)
                .HasDefaultValue(1)
                .HasColumnName("Repeat_Count");
            entity.Property(e => e.Source).HasMaxLength(200);

            entity.HasOne(d => d.Category).WithMany(p => p.Dhikrs)
                .HasForeignKey(d => d.CategoryId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK_Dhikr_Category");
        });

        modelBuilder.Entity<Donation>(entity =>
        {
            entity.HasKey(e => e.DonationId).HasName("PK__DONATION__E3A7BA9294F2B602");

            entity.ToTable("DONATION", tb => tb.HasTrigger("trg_Donation_ActiveCampaignOnly"));

            entity.Property(e => e.DonationId).HasColumnName("Donation_ID");
            entity.Property(e => e.Amount).HasColumnType("decimal(12, 2)");
            entity.Property(e => e.CampaignId).HasColumnName("Campaign_ID");
            entity.Property(e => e.DonationDate)
                .HasDefaultValueSql("(sysdatetime())")
                .HasColumnName("Donation_Date");
            entity.Property(e => e.Status)
                .HasMaxLength(15)
                .IsUnicode(false)
                .HasDefaultValue("Recorded");
            entity.Property(e => e.UserId).HasColumnName("User_ID");

            entity.HasOne(d => d.Campaign).WithMany(p => p.Donations)
                .HasForeignKey(d => d.CampaignId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK_Donation_Campaign");

            entity.HasOne(d => d.User).WithMany(p => p.Donations)
                .HasForeignKey(d => d.UserId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK_Donation_User");
        });

        modelBuilder.Entity<Favorite>(entity =>
        {
            entity.HasKey(e => e.FavId).HasName("PK__FAVORITE__32266CCF73EE33C9");

            entity.ToTable("FAVORITE");

            entity.HasIndex(e => new { e.UserId, e.DhikrId }, "UQ_Fav_User_Dhikr").IsUnique();

            entity.Property(e => e.FavId).HasColumnName("Fav_ID");
            entity.Property(e => e.DhikrId).HasColumnName("Dhikr_ID");
            entity.Property(e => e.UserId).HasColumnName("User_ID");

            entity.HasOne(d => d.Dhikr).WithMany(p => p.Favorites)
                .HasForeignKey(d => d.DhikrId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK_Fav_Dhikr");

            entity.HasOne(d => d.User).WithMany(p => p.Favorites)
                .HasForeignKey(d => d.UserId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK_Fav_User");
        });

        modelBuilder.Entity<QuranChapter>(entity =>
        {
            entity.HasKey(e => e.ChapterNum).HasName("PK__QURAN_CH__D9D032A59CCF8973");

            entity.ToTable("QURAN_CHAPTER");

            entity.Property(e => e.ChapterNum)
                .ValueGeneratedNever()
                .HasColumnName("Chapter_Num");
            entity.Property(e => e.NameArabic)
                .HasMaxLength(50)
                .HasColumnName("Name_Arabic");
            entity.Property(e => e.NameEnglish)
                .HasMaxLength(50)
                .HasColumnName("Name_English");
        });

        modelBuilder.Entity<QuranVerse>(entity =>
        {
            entity.HasKey(e => new { e.ChapterNum, e.VerseNum }).HasName("PK_Quran_Verse");

            entity.ToTable("QURAN_VERSE");

            entity.Property(e => e.PageNum).HasColumnName("Page_Num");
            entity.Property(e => e.ChapterNum).HasColumnName("Chapter_Num");
            entity.Property(e => e.VerseNum).HasColumnName("Verse_Num");
            entity.Property(e => e.TextArabic).HasColumnName("Text_Arabic");

            entity.HasOne(d => d.ChapterNumNavigation).WithMany(p => p.QuranVerses)
                .HasForeignKey(d => d.ChapterNum)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK_Verse_Chapter");
        });

        modelBuilder.Entity<ReadingGoal>(entity =>
        {
            entity.HasKey(e => e.ReadingId).HasName("PK__READING___FC949F8B726A8B3A");

            entity.ToTable("READING_GOAL");

            entity.Property(e => e.ReadingId).HasColumnName("Reading_ID");
            entity.Property(e => e.DailyTarget).HasColumnName("Daily_Target");
            entity.Property(e => e.EndDate).HasColumnName("End_Date");
            entity.Property(e => e.StartDate).HasColumnName("Start_Date");
            entity.Property(e => e.UserId).HasColumnName("User_ID");

            entity.HasOne(d => d.User).WithMany(p => p.ReadingGoals)
                .HasForeignKey(d => d.UserId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK_RGoal_User");
        });

        modelBuilder.Entity<ReadingSession>(entity =>
        {
            entity.HasKey(e => e.SessionId).HasName("PK__READING___E9CBB3124402824B");

            entity.ToTable("READING_SESSION");

            entity.Property(e => e.SessionId).HasColumnName("Session_ID");
            entity.Property(e => e.EndAt).HasColumnName("End_At");
            entity.Property(e => e.StartAt).HasColumnName("Start_At");
            entity.Property(e => e.UserId).HasColumnName("User_ID");

            entity.HasOne(d => d.User).WithMany(p => p.ReadingSessions)
                .HasForeignKey(d => d.UserId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK_Session_User");

            entity.HasMany(d => d.QuranVerses).WithMany(p => p.Sessions)
                .UsingEntity<Dictionary<string, object>>(
                    "SessionVerse",
                    r => r.HasOne<QuranVerse>().WithMany()
                        .HasForeignKey("ChapterNum", "VerseNum")
                        .OnDelete(DeleteBehavior.ClientSetNull)
                        .HasConstraintName("FK_SV_Verse"),
                    l => l.HasOne<ReadingSession>().WithMany()
                        .HasForeignKey("SessionId")
                        .HasConstraintName("FK_SV_Session"),
                    j =>
                    {
                        j.HasKey("SessionId", "ChapterNum", "VerseNum").HasName("PK_Session_Verse");
                        j.ToTable("SESSION_VERSE");
                        j.IndexerProperty<int>("SessionId").HasColumnName("Session_ID");
                        j.IndexerProperty<int>("ChapterNum").HasColumnName("Chapter_Num");
                        j.IndexerProperty<int>("VerseNum").HasColumnName("Verse_Num");
                    });
        });

        modelBuilder.Entity<SessionPage>(entity =>
        {
            entity.HasKey(e => new { e.SessionId, e.ChapterNum, e.PageNum }).HasName("PK_Session_Page");

            entity.ToTable("SESSION_PAGE");

            entity.Property(e => e.SessionId).HasColumnName("Session_ID");
            entity.Property(e => e.ChapterNum).HasColumnName("Chapter_Num");
            entity.Property(e => e.PageNum).HasColumnName("Page_Num");

            entity.HasOne(d => d.Session).WithMany(p => p.SessionPages)
                .HasForeignKey(d => d.SessionId)
                .HasConstraintName("FK_SP_Session");
        });

        modelBuilder.Entity<User>(entity =>
        {
            entity.HasKey(e => e.UserId).HasName("PK__USER__206D91909187FC6B");

            entity.ToTable("USER");

            entity.HasIndex(e => e.Email, "UQ_User_Email").IsUnique();

            entity.Property(e => e.UserId).HasColumnName("User_ID");
            entity.Property(e => e.Email).HasMaxLength(150);
            entity.Property(e => e.FullName)
                .HasMaxLength(100)
                .HasColumnName("Full_Name");
            entity.Property(e => e.IsActive)
                .HasDefaultValue(true)
                .HasColumnName("Is_Active");
            entity.Property(e => e.PasswordHash)
                .HasMaxLength(64)
                .HasColumnName("Password_Hash");
            entity.Property(e => e.Role)
                .HasMaxLength(10)
                .IsUnicode(false)
                .HasDefaultValue("User");
        });

        modelBuilder.Entity<UserProgress>(entity =>
        {
            entity.HasKey(e => e.UserProgressId).HasName("PK__USER_PRO__F6AF0839B0F795C2");

            entity.ToTable("USER_PROGRESS");

            entity.Property(e => e.UserProgressId).HasColumnName("User_Progress_ID");
            entity.Property(e => e.EndDate).HasColumnName("End_Date");
            entity.Property(e => e.StartDate).HasColumnName("Start_Date");
            entity.Property(e => e.UserId).HasColumnName("User_ID");

            entity.HasOne(d => d.User).WithMany(p => p.UserProgresses)
                .HasForeignKey(d => d.UserId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK_Progress_User");
        });

        modelBuilder.Entity<VwCampaignDonationSummary>(entity =>
        {
            entity
                .HasNoKey()
                .ToView("vw_CampaignDonationSummary");

            entity.Property(e => e.CampaignId).HasColumnName("Campaign_ID");
            entity.Property(e => e.CategoryName)
                .HasMaxLength(100)
                .HasColumnName("Category_Name");
            entity.Property(e => e.DonationsCount).HasColumnName("Donations_Count");
            entity.Property(e => e.Status)
                .HasMaxLength(15)
                .IsUnicode(false);
            entity.Property(e => e.TargetAmount)
                .HasColumnType("decimal(12, 2)")
                .HasColumnName("Target_Amount");
            entity.Property(e => e.Title).HasMaxLength(150);
            entity.Property(e => e.TotalDonations)
                .HasColumnType("decimal(38, 2)")
                .HasColumnName("Total_Donations");
        });

        modelBuilder.Entity<VwDhikrWithCategory>(entity =>
        {
            entity
                .HasNoKey()
                .ToView("vw_DhikrWithCategory");

            entity.Property(e => e.CategoryDescription)
                .HasMaxLength(300)
                .HasColumnName("Category_Description");
            entity.Property(e => e.CategoryId).HasColumnName("Category_ID");
            entity.Property(e => e.CategoryName)
                .HasMaxLength(100)
                .HasColumnName("Category_Name");
            entity.Property(e => e.DhikrId).HasColumnName("Dhikr_ID");
            entity.Property(e => e.DhikrText).HasColumnName("Dhikr_Text");
            entity.Property(e => e.RepeatCount).HasColumnName("Repeat_Count");
            entity.Property(e => e.Source).HasMaxLength(200);
        });

        modelBuilder.Entity<VwQuranChapterVerse>(entity =>
        {
            entity
                .HasNoKey()
                .ToView("vw_QuranChapterVerses");

            entity.Property(e => e.ChapterNum).HasColumnName("Chapter_Num");
            entity.Property(e => e.NameArabic)
                .HasMaxLength(50)
                .HasColumnName("Name_Arabic");
            entity.Property(e => e.NameEnglish)
                .HasMaxLength(50)
                .HasColumnName("Name_English");
            entity.Property(e => e.TextArabic).HasColumnName("Text_Arabic");
            entity.Property(e => e.VerseNum).HasColumnName("Verse_Num");
        });

        modelBuilder.Entity<VwUserFavorite>(entity =>
        {
            entity
                .HasNoKey()
                .ToView("vw_UserFavorites");

            entity.Property(e => e.CategoryName)
                .HasMaxLength(100)
                .HasColumnName("Category_Name");
            entity.Property(e => e.DhikrId).HasColumnName("Dhikr_ID");
            entity.Property(e => e.DhikrText).HasColumnName("Dhikr_Text");
            entity.Property(e => e.FavId).HasColumnName("Fav_ID");
            entity.Property(e => e.FullName)
                .HasMaxLength(100)
                .HasColumnName("Full_Name");
            entity.Property(e => e.RepeatCount).HasColumnName("Repeat_Count");
            entity.Property(e => e.Source).HasMaxLength(200);
            entity.Property(e => e.UserId).HasColumnName("User_ID");
        });

        modelBuilder.Entity<WorshipGoal>(entity =>
        {
            entity.HasKey(e => e.WorshipId).HasName("PK__WORSHIP___9B59FBA637FCD9F0");

            entity.ToTable("WORSHIP_GOAL");

            entity.Property(e => e.WorshipId).HasColumnName("Worship_ID");
            entity.Property(e => e.Description).HasMaxLength(200);
            entity.Property(e => e.EndDate).HasColumnName("End_Date");
            entity.Property(e => e.StartDate).HasColumnName("Start_Date");
            entity.Property(e => e.Status)
                .HasMaxLength(15)
                .IsUnicode(false)
                .HasDefaultValue("In Progress");
            entity.Property(e => e.Title).HasMaxLength(150);
            entity.Property(e => e.UserId).HasColumnName("User_ID");

            entity.HasOne(d => d.User).WithMany(p => p.WorshipGoals)
                .HasForeignKey(d => d.UserId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK_WGoal_User");
        });

        OnModelCreatingPartial(modelBuilder);
    }

    partial void OnModelCreatingPartial(ModelBuilder modelBuilder);
}
