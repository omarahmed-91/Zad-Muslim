USE ZadAlMuslimDB;
GO


/*============================================================
  PART 1: VIEWS
============================================================*/

CREATE OR ALTER VIEW dbo.vw_DhikrWithCategory
AS
SELECT
    d.Dhikr_ID,
    d.[Text] AS Dhikr_Text,
    d.Source,
    d.Repeat_Count,
    c.Category_ID,
    c.[Name] AS Category_Name,
    c.[Description] AS Category_Description
FROM dbo.DHIKR AS d
INNER JOIN dbo.CONTENT_CATEGORY AS c
    ON d.Category_ID = c.Category_ID;
GO


CREATE OR ALTER VIEW dbo.vw_UserFavorites
AS
SELECT
    f.Fav_ID,
    u.User_ID,
    u.Full_Name,
    d.Dhikr_ID,
    d.[Text] AS Dhikr_Text,
    d.Source,
    d.Repeat_Count,
    c.[Name] AS Category_Name
FROM dbo.FAVORITE AS f
INNER JOIN dbo.[USER] AS u
    ON f.User_ID = u.User_ID
INNER JOIN dbo.DHIKR AS d
    ON f.Dhikr_ID = d.Dhikr_ID
INNER JOIN dbo.CONTENT_CATEGORY AS c
    ON d.Category_ID = c.Category_ID;
GO


CREATE OR ALTER VIEW dbo.vw_QuranChapterVerses
AS
SELECT
    ch.Chapter_Num,
    ch.Name_Arabic,
    ch.Name_English,
    v.Verse_Num,
    v.Text_Arabic
FROM dbo.QURAN_CHAPTER AS ch
INNER JOIN dbo.QURAN_VERSE AS v
    ON ch.Chapter_Num = v.Chapter_Num;
GO


CREATE OR ALTER VIEW dbo.vw_CampaignDonationSummary
AS
SELECT
    c.Campaign_ID,
    c.Title,
    c.Status,
    c.Target_Amount,
    cc.[Name] AS Category_Name,
    COALESCE(SUM(d.Amount), 0) AS Total_Donations,
    COUNT(d.Donation_ID) AS Donations_Count
FROM dbo.CHARITY_CAMPAIGN AS c
INNER JOIN dbo.CAMPAIGN_CATEGORY AS cc
    ON c.Category_ID = cc.Category_ID
LEFT JOIN dbo.DONATION AS d
    ON c.Campaign_ID = d.Campaign_ID
GROUP BY
    c.Campaign_ID,
    c.Title,
    c.Status,
    c.Target_Amount,
    cc.[Name];
GO


/*============================================================
  PART 2: TRIGGERS
============================================================*/


CREATE OR ALTER TRIGGER dbo.trg_Donation_ActiveCampaignOnly
ON dbo.DONATION
AFTER INSERT, UPDATE
AS
BEGIN
    SET NOCOUNT ON;

    IF EXISTS
    (
        SELECT 1
        FROM inserted AS i
        INNER JOIN dbo.CHARITY_CAMPAIGN AS c
            ON c.Campaign_ID = i.Campaign_ID
        WHERE c.Status <> 'Active'
    )
    BEGIN
        ROLLBACK TRANSACTION;
        THROW 50001,
              'Donation is allowed only for an Active campaign.',
              1;
    END;
END;
GO


CREATE OR ALTER TRIGGER dbo.trg_CampaignUpdate_ActiveCampaignOnly
ON dbo.CAMPAIGN_UPDATE
AFTER INSERT, UPDATE
AS
BEGIN
    SET NOCOUNT ON;

    IF EXISTS
    (
        SELECT 1
        FROM inserted AS i
        INNER JOIN dbo.CHARITY_CAMPAIGN AS c
            ON c.Campaign_ID = i.Campaign_ID
        WHERE c.Status <> 'Active'
    )
    BEGIN
        ROLLBACK TRANSACTION;
        THROW 50002,
              'Updates can be posted only for an Active campaign.',
              1;
    END;
END;
GO


/*============================================================
  PART 3: TEST THE VIEWS
  These SELECT statements display the results of each view.
============================================================*/

SELECT * FROM dbo.vw_DhikrWithCategory;
GO

SELECT * FROM dbo.vw_UserFavorites;
GO

SELECT * FROM dbo.vw_QuranChapterVerses;
GO

SELECT * FROM dbo.vw_CampaignDonationSummary;
GO

/* To see the created views and triggers: */
SELECT
    name AS Object_Name,
    type_desc AS Object_Type
FROM sys.objects
WHERE type IN ('V', 'TR')
  AND is_ms_shipped = 0
ORDER BY type_desc, name;
GO
