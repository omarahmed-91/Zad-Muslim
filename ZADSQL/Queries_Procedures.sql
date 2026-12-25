
USE ZadAlMuslimDB;
GO


/*============================================================
  PART 1: BASIC QUERIES
============================================================*/


/* 1. Display all users */
SELECT
    User_ID,
    Full_Name,
    Email,
    Role
FROM [USER];
GO


/* 2. Display all content categories */
SELECT *
FROM CONTENT_CATEGORY;
GO

/* 3. Display all Dhikr with their categories */
SELECT
    d.Dhikr_ID,
    d.[Text],
    d.Source,
    d.Repeat_Count,
    c.[Name] AS Category_Name
FROM DHIKR d
INNER JOIN CONTENT_CATEGORY c
    ON d.Category_ID = c.Category_ID;
GO

/* 4. Search for Dhikr by text */
SELECT
    Dhikr_ID,
    [Text],
    Source
FROM DHIKR
WHERE [Text] LIKE N'%الحمد لله%';
GO

/* 5. Display all Quran chapters */
SELECT *
FROM QURAN_CHAPTER
ORDER BY Chapter_Num;
GO


/* 6. Display verses of a specific chapter */
DECLARE @ChapterNum INT = 1;

SELECT
    Chapter_Num,
    Verse_Num,
    Text_Arabic
FROM QURAN_VERSE
WHERE Chapter_Num = @ChapterNum
ORDER BY Verse_Num;
GO

/* 7. Display all reading goals */
SELECT
    r.Reading_ID,
    u.Full_Name,
    r.Daily_Target,
    r.Start_Date,
    r.End_Date
FROM READING_GOAL r
INNER JOIN [USER] u
    ON r.User_ID = u.User_ID;
GO

/* 8. Display all worship goals */
SELECT
    w.Worship_ID,
    u.Full_Name,
    w.Title,
    w.Status,
    w.Start_Date,
    w.End_Date
FROM WORSHIP_GOAL w
INNER JOIN [USER] u
    ON w.User_ID = u.User_ID;
GO

/* 9. Display active charity campaigns */
SELECT
    Campaign_ID,
    Title,
    Description,
    Target_Amount,
    Start_Date,
    End_Date
FROM CHARITY_CAMPAIGN
WHERE Status = 'Active';
GO


/* 10. Display donations with user and campaign details */
SELECT
    d.Donation_ID,
    u.Full_Name,
    c.Title AS Campaign_Title,
    d.Amount,
    d.Status,
    d.Donation_Date
FROM DONATION d
INNER JOIN [USER] u
    ON d.User_ID = u.User_ID
INNER JOIN CHARITY_CAMPAIGN c
    ON d.Campaign_ID = c.Campaign_ID;
GO


/*============================================================
  PART 2: STORED PROCEDURES
============================================================*/

CREATE OR ALTER PROCEDURE dbo.sp_RegisterUser
    @Full_Name NVARCHAR(100),
    @Email NVARCHAR(150),
    @Password_Hash VARBINARY(64),
    @Role VARCHAR(10) = 'User'
AS
BEGIN
    SET NOCOUNT ON;

    IF @Full_Name IS NULL OR LTRIM(RTRIM(@Full_Name)) = ''
        THROW 50001, 'Full name is required.', 1;

    IF @Email IS NULL OR LTRIM(RTRIM(@Email)) = ''
        THROW 50002, 'Email is required.', 1;

    IF @Password_Hash IS NULL
        THROW 50003, 'Password hash is required.', 1;

    IF @Role NOT IN ('User', 'Admin')
        THROW 50004, 'Role must be User or Admin.', 1;

    IF EXISTS (SELECT 1 FROM [USER] WHERE Email = @Email)
        THROW 50005, 'This email is already registered.', 1;

    INSERT INTO [USER]
        (Full_Name, Email, Password_Hash, Role)
    VALUES
        (@Full_Name, @Email, @Password_Hash, @Role);

    SELECT
        User_ID,
        Full_Name,
        Email,
        Role
    FROM [USER]
    WHERE User_ID = SCOPE_IDENTITY();
END;
GO


CREATE OR ALTER PROCEDURE dbo.sp_AddFavorite
    @User_ID INT,
    @Dhikr_ID INT
AS
BEGIN
    SET NOCOUNT ON;

    IF NOT EXISTS (SELECT 1 FROM [USER] WHERE User_ID = @User_ID)
        THROW 50006, 'User does not exist.', 1;

    IF NOT EXISTS
    (
        SELECT 1
        FROM DHIKR
        WHERE Dhikr_ID = @Dhikr_ID
    )
        THROW 50007, 'Dhikr does not exist.', 1;

    IF EXISTS
    (
        SELECT 1
        FROM FAVORITE
        WHERE User_ID = @User_ID
          AND Dhikr_ID = @Dhikr_ID
    )
        THROW 50008, 'Dhikr is already in favorites.', 1;

    INSERT INTO FAVORITE (User_ID, Dhikr_ID)
    VALUES (@User_ID, @Dhikr_ID);

    SELECT *
    FROM FAVORITE
    WHERE Fav_ID = SCOPE_IDENTITY();
END;
GO


/*------------------------------------------------------------
  PROCEDURE 3: Remove Dhikr from user favorites
------------------------------------------------------------*/
CREATE OR ALTER PROCEDURE dbo.sp_RemoveFavorite
    @User_ID INT,
    @Dhikr_ID INT
AS
BEGIN
    SET NOCOUNT ON;

    DELETE FROM FAVORITE
    WHERE User_ID = @User_ID
      AND Dhikr_ID = @Dhikr_ID;

    IF @@ROWCOUNT = 0
        THROW 50009, 'Favorite record was not found.', 1;

    SELECT 'Favorite removed successfully.' AS Result;
END;
GO


CREATE OR ALTER PROCEDURE dbo.sp_GetUserFavorites
    @User_ID INT
AS
BEGIN
    SET NOCOUNT ON;

    SELECT
        f.Fav_ID,
        d.Dhikr_ID,
        d.[Text],
        d.Source,
        d.Repeat_Count,
        c.[Name] AS Category_Name
    FROM FAVORITE f
    INNER JOIN DHIKR d
        ON f.Dhikr_ID = d.Dhikr_ID
    INNER JOIN CONTENT_CATEGORY c
        ON d.Category_ID = c.Category_ID
    WHERE f.User_ID = @User_ID
    ORDER BY f.Fav_ID DESC;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_SearchDhikr
    @SearchText NVARCHAR(200)
AS
BEGIN
    SET NOCOUNT ON;

    SELECT
        d.Dhikr_ID,
        d.[Text],
        d.Source,
        d.Repeat_Count,
        c.[Name] AS Category_Name
    FROM DHIKR d
    INNER JOIN CONTENT_CATEGORY c
        ON d.Category_ID = c.Category_ID
    WHERE d.[Text] LIKE N'%' + @SearchText + N'%';
END;
GO


CREATE OR ALTER PROCEDURE dbo.sp_GetSurahVerses
    @Chapter_Num INT
AS
BEGIN
    SET NOCOUNT ON;

    IF NOT EXISTS
    (
        SELECT 1
        FROM QURAN_CHAPTER
        WHERE Chapter_Num = @Chapter_Num
    )
        THROW 50010, 'Quran chapter does not exist.', 1;

    SELECT
        c.Chapter_Num,
        c.Name_Arabic,
        c.Name_English,
        v.Verse_Num,
        v.Text_Arabic
    FROM QURAN_CHAPTER c
    INNER JOIN QURAN_VERSE v
        ON c.Chapter_Num = v.Chapter_Num
    WHERE c.Chapter_Num = @Chapter_Num
    ORDER BY v.Verse_Num;
END;
GO


CREATE OR ALTER PROCEDURE dbo.sp_CreateReadingGoal
    @User_ID INT,
    @Daily_Target INT,
    @Start_Date DATE,
    @End_Date DATE = NULL
AS
BEGIN
    SET NOCOUNT ON;

    IF NOT EXISTS (SELECT 1 FROM [USER] WHERE User_ID = @User_ID)
        THROW 50011, 'User does not exist.', 1;

    IF @Daily_Target <= 0
        THROW 50012, 'Daily target must be greater than zero.', 1;

    IF @End_Date IS NOT NULL AND @End_Date < @Start_Date
        THROW 50013, 'End date cannot be before start date.', 1;

    INSERT INTO READING_GOAL
        (User_ID, Daily_Target, Start_Date, End_Date)
    VALUES
        (@User_ID, @Daily_Target, @Start_Date, @End_Date);

    SELECT *
    FROM READING_GOAL
    WHERE Reading_ID = SCOPE_IDENTITY();
END;
GO


CREATE OR ALTER PROCEDURE dbo.sp_CreateWorshipGoal
    @User_ID INT,
    @Title NVARCHAR(150),
    @Start_Date DATE,
    @End_Date DATE = NULL
AS
BEGIN
    SET NOCOUNT ON;

    IF NOT EXISTS (SELECT 1 FROM [USER] WHERE User_ID = @User_ID)
        THROW 50014, 'User does not exist.', 1;

    IF @Title IS NULL OR LTRIM(RTRIM(@Title)) = ''
        THROW 50015, 'Worship goal title is required.', 1;

    IF @End_Date IS NOT NULL AND @End_Date < @Start_Date
        THROW 50016, 'End date cannot be before start date.', 1;

    INSERT INTO WORSHIP_GOAL
        (User_ID, Title, Start_Date, End_Date)
    VALUES
        (@User_ID, @Title, @Start_Date, @End_Date);

    SELECT *
    FROM WORSHIP_GOAL
    WHERE Worship_ID = SCOPE_IDENTITY();
END;
GO


CREATE OR ALTER PROCEDURE dbo.sp_GetActiveCampaigns
AS
BEGIN
    SET NOCOUNT ON;

    SELECT
        c.Campaign_ID,
        c.Title,
        c.Description,
        c.Target_Amount,
        c.Start_Date,
        c.End_Date,
        cc.[Name] AS Category_Name
    FROM CHARITY_CAMPAIGN c
    INNER JOIN CAMPAIGN_CATEGORY cc
        ON c.Category_ID = cc.Category_ID
    WHERE c.Status = 'Active'
      AND CAST(GETDATE() AS DATE) BETWEEN c.Start_Date AND c.End_Date
    ORDER BY c.Start_Date;
END;
GO


CREATE OR ALTER PROCEDURE dbo.sp_AddDonation
    @User_ID INT,
    @Campaign_ID INT,
    @Amount DECIMAL(12,2)
AS
BEGIN
    SET NOCOUNT ON;

    IF NOT EXISTS (SELECT 1 FROM [USER] WHERE User_ID = @User_ID)
        THROW 50017, 'User does not exist.', 1;

    IF @Amount <= 0
        THROW 50018, 'Donation amount must be greater than zero.', 1;

    IF NOT EXISTS
    (
        SELECT 1
        FROM CHARITY_CAMPAIGN
        WHERE Campaign_ID = @Campaign_ID
          AND Status = 'Active'
          AND CAST(GETDATE() AS DATE) BETWEEN Start_Date AND End_Date
    )
        THROW 50019, 'Campaign is not active or is outside its dates.', 1;

    INSERT INTO DONATION
        (User_ID, Campaign_ID, Amount)
    VALUES
        (@User_ID, @Campaign_ID, @Amount);

    SELECT *
    FROM DONATION
    WHERE Donation_ID = SCOPE_IDENTITY();
END;
GO


/*============================================================
  PART 3: PROCEDURE EXECUTION EXAMPLES
  Uncomment an example and replace the IDs with existing IDs.
============================================================*/

/*
-- Register user example:
EXEC dbo.sp_RegisterUser
    @Full_Name = N'Ahmed Ali',
    @Email = N'ahmed@example.com',
    @Password_Hash = 0x0123456789ABCDEF,
    @Role = 'User';

-- Add favorite example:
EXEC dbo.sp_AddFavorite
    @User_ID = 1,
    @Dhikr_ID = 1;

-- Remove favorite example:
EXEC dbo.sp_RemoveFavorite
    @User_ID = 1,
    @Dhikr_ID = 1;

-- Get user favorites:
EXEC dbo.sp_GetUserFavorites
    @User_ID = 1;

-- Search Dhikr:
EXEC dbo.sp_SearchDhikr
    @SearchText = N'الحمد';

-- Get Quran chapter:
EXEC dbo.sp_GetSurahVerses
    @Chapter_Num = 1;

-- Create reading goal:
EXEC dbo.sp_CreateReadingGoal
    @User_ID = 1,
    @Daily_Target = 5,
    @Start_Date = '2026-12-11',
    @End_Date = '2027-01-11';

-- Create worship goal:
EXEC dbo.sp_CreateWorshipGoal
    @User_ID = 1,
    @Title = N'صلاة الضحى يومياً',
    @Start_Date = '2026-12-11';

-- Get active campaigns:
EXEC dbo.sp_GetActiveCampaigns;

-- Add donation:
EXEC dbo.sp_AddDonation
    @User_ID = 1,
    @Campaign_ID = 1,
    @Amount = 100;
*/
GO


/*============================================================
  PART 4: CHECK CREATED PROCEDURES
============================================================*/

SELECT
    name AS Procedure_Name
FROM sys.procedures
WHERE is_ms_shipped = 0
ORDER BY name;
GO
