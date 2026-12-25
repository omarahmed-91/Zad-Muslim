
USE ZadAlMuslimDB;
GO
/*============================================================
  REPORT 1: GENERAL DASHBOARD
  Overall statistics for the administrator
============================================================*/

SELECT
    (SELECT COUNT(*) FROM [USER]) AS Total_Users,

    (SELECT COUNT(*)
     FROM [USER]
     WHERE Role = 'User') AS Regular_Users,

    (SELECT COUNT(*)
     FROM [USER]
     WHERE Role = 'Admin') AS Admin_Users,

    (SELECT COUNT(*) FROM DHIKR) AS Total_Dhikr,

    (SELECT COUNT(*) FROM FAVORITE) AS Total_Favorites,

    (SELECT COUNT(*) FROM QURAN_CHAPTER) AS Total_Chapters,

    (SELECT COUNT(*) FROM QURAN_VERSE) AS Total_Verses,

    (SELECT COUNT(*) FROM READING_SESSION) AS Total_Reading_Sessions,

    (SELECT COUNT(*) FROM WORSHIP_GOAL) AS Total_Worship_Goals,

    (SELECT COUNT(*) FROM CHARITY_CAMPAIGN) AS Total_Campaigns,

    (SELECT COUNT(*) FROM DONATION) AS Total_Donations,

    (SELECT ISNULL(SUM(Amount), 0)
     FROM DONATION) AS Total_Donated_Amount;
GO


/*============================================================
  REPORT 2: USER STATISTICS
  Number of users and their roles
============================================================*/

SELECT
    Role,
    COUNT(*) AS Number_Of_Users
FROM [USER]
GROUP BY Role
ORDER BY Role;
GO


/*============================================================
  REPORT 3: USER ACTIVITY SUMMARY
  Reading sessions, favorites, goals and donations
============================================================*/

SELECT
    u.User_ID,
    u.Full_Name,
    u.Email,

    (SELECT COUNT(*)
     FROM READING_SESSION rs
     WHERE rs.User_ID = u.User_ID) AS Reading_Sessions,

    (SELECT COUNT(*)
     FROM FAVORITE f
     WHERE f.User_ID = u.User_ID) AS Total_Favorites,

    (SELECT COUNT(*)
     FROM READING_GOAL rg
     WHERE rg.User_ID = u.User_ID) AS Reading_Goals,

    (SELECT COUNT(*)
     FROM WORSHIP_GOAL wg
     WHERE wg.User_ID = u.User_ID) AS Worship_Goals,

    (SELECT COUNT(*)
     FROM DONATION d
     WHERE d.User_ID = u.User_ID) AS Number_Of_Donations,

    (SELECT ISNULL(SUM(d.Amount), 0)
     FROM DONATION d
     WHERE d.User_ID = u.User_ID) AS Total_Donated

FROM [USER] u
ORDER BY u.User_ID;
GO


/*============================================================
  REPORT 4: DHIKR BY CATEGORY
  Number of adhkar in each category
============================================================*/

SELECT
    c.Category_ID,
    c.Name AS Category_Name,

    COUNT(d.Dhikr_ID) AS Total_Dhikr

FROM CONTENT_CATEGORY c
LEFT JOIN DHIKR d
    ON c.Category_ID = d.Category_ID

GROUP BY
    c.Category_ID,
    c.Name

ORDER BY Total_Dhikr DESC;
GO


/*============================================================
  REPORT 5: MOST FAVORITE DHIKR
  Most saved adhkar by users
============================================================*/

SELECT TOP 10
    d.Dhikr_ID,
    d.[Text],
    c.Name AS Category_Name,

    COUNT(f.Fav_ID) AS Favorite_Count

FROM DHIKR d

INNER JOIN CONTENT_CATEGORY c
    ON d.Category_ID = c.Category_ID

LEFT JOIN FAVORITE f
    ON d.Dhikr_ID = f.Dhikr_ID

GROUP BY
    d.Dhikr_ID,
    d.[Text],
    c.Name

ORDER BY Favorite_Count DESC;
GO


/*============================================================
  REPORT 6: QURAN STATISTICS
  Number of verses in each Quran chapter
============================================================*/

SELECT
    c.Chapter_Num,
    c.Name_Arabic,
    c.Name_English,

    COUNT(v.Verse_Num) AS Total_Verses

FROM QURAN_CHAPTER c

LEFT JOIN QURAN_VERSE v
    ON c.Chapter_Num = v.Chapter_Num

GROUP BY
    c.Chapter_Num,
    c.Name_Arabic,
    c.Name_English

ORDER BY c.Chapter_Num;
GO


/*============================================================
  REPORT 7: READING ACTIVITY
  Reading sessions and duration per user
============================================================*/

SELECT
    u.User_ID,
    u.Full_Name,

    COUNT(rs.Session_ID) AS Total_Sessions,

    SUM(CASE
        WHEN rs.End_At IS NOT NULL
        THEN DATEDIFF(MINUTE, rs.Start_At, rs.End_At)
        ELSE 0
    END) AS Total_Reading_Minutes,

    AVG(CASE
        WHEN rs.End_At IS NOT NULL
        THEN CAST(
            DATEDIFF(MINUTE, rs.Start_At, rs.End_At)
            AS DECIMAL(10,2)
        )
        ELSE NULL
    END) AS Average_Session_Minutes

FROM [USER] u

LEFT JOIN READING_SESSION rs
    ON u.User_ID = rs.User_ID

GROUP BY
    u.User_ID,
    u.Full_Name

ORDER BY Total_Sessions DESC;
GO


/*============================================================
  REPORT 8: MOST READ QURAN CHAPTERS
  Based on verses linked to reading sessions
============================================================*/

SELECT TOP 10
    c.Chapter_Num,
    c.Name_Arabic,
    c.Name_English,

    COUNT(*) AS Total_Read_Verses,

    COUNT(DISTINCT sv.Session_ID) AS Reading_Sessions

FROM SESSION_VERSE sv

INNER JOIN QURAN_CHAPTER c
    ON sv.Chapter_Num = c.Chapter_Num

GROUP BY
    c.Chapter_Num,
    c.Name_Arabic,
    c.Name_English

ORDER BY Total_Read_Verses DESC;
GO


/*============================================================
  REPORT 9: READING GOALS STATISTICS
  Reading goals by user
============================================================*/

SELECT
    u.User_ID,
    u.Full_Name,

    COUNT(r.Reading_ID) AS Total_Reading_Goals,

    SUM(CASE
        WHEN r.End_Date IS NULL
          OR r.End_Date >= CAST(GETDATE() AS DATE)
        THEN 1
        ELSE 0
    END) AS Current_Or_Future_Goals,

    AVG(CAST(r.Daily_Target AS DECIMAL(10,2)))
        AS Average_Daily_Target

FROM [USER] u

LEFT JOIN READING_GOAL r
    ON u.User_ID = r.User_ID

GROUP BY
    u.User_ID,
    u.Full_Name

ORDER BY Total_Reading_Goals DESC;
GO


/*============================================================
  REPORT 10: WORSHIP GOALS COMPLETION
  Completed vs In Progress goals
============================================================*/

SELECT
    Status,
    COUNT(*) AS Total_Goals

FROM WORSHIP_GOAL

GROUP BY Status

ORDER BY Total_Goals DESC;
GO


/*============================================================
  REPORT 11: WORSHIP GOALS BY USER
  Detailed worship goal report
============================================================*/

SELECT
    u.User_ID,
    u.Full_Name,

    COUNT(w.Worship_ID) AS Total_Goals,

    SUM(CASE
        WHEN w.Status = 'Completed' THEN 1
        ELSE 0
    END) AS Completed_Goals,

    SUM(CASE
        WHEN w.Status = 'In Progress' THEN 1
        ELSE 0
    END) AS In_Progress_Goals,

    CAST(
        100.0 *
        SUM(CASE WHEN w.Status = 'Completed' THEN 1 ELSE 0 END)
        / NULLIF(COUNT(w.Worship_ID), 0)
        AS DECIMAL(5,2)
    ) AS Completion_Percentage

FROM [USER] u

LEFT JOIN WORSHIP_GOAL w
    ON u.User_ID = w.User_ID

GROUP BY
    u.User_ID,
    u.Full_Name

ORDER BY Completion_Percentage DESC;
GO


/*============================================================
  REPORT 12: USER PROGRESS RECORDS
  Stored progress periods for each user

  Note:
  USER_PROGRESS only stores User_ID, Start_Date and End_Date.
  Therefore, activity counts are calculated from source tables
  for the same period instead of assuming stored totals.
============================================================*/

SELECT
    up.User_Progress_ID,
    u.Full_Name,
    up.Start_Date,
    up.End_Date,

    (
        SELECT COUNT(*)
        FROM READING_SESSION rs
        WHERE rs.User_ID = up.User_ID
          AND rs.Start_At >= CAST(up.Start_Date AS DATETIME2)
          AND rs.Start_At < DATEADD(
                DAY, 1, CAST(up.End_Date AS DATETIME2)
          )
    ) AS Reading_Sessions_In_Period,

    (
        SELECT COUNT(*)
        FROM WORSHIP_GOAL wg
        WHERE wg.User_ID = up.User_ID
          AND wg.Status = 'Completed'
          AND wg.Start_Date <= up.End_Date
          AND (
              wg.End_Date IS NULL
              OR wg.End_Date >= up.Start_Date
          )
    ) AS Completed_Worship_Goals,

    (
        SELECT ISNULL(SUM(d.Amount), 0)
        FROM DONATION d
        WHERE d.User_ID = up.User_ID
          AND d.Donation_Date >= CAST(up.Start_Date AS DATETIME2)
          AND d.Donation_Date < DATEADD(
                DAY, 1, CAST(up.End_Date AS DATETIME2)
          )
    ) AS Donations_In_Period

FROM USER_PROGRESS up

INNER JOIN [USER] u
    ON up.User_ID = u.User_ID

ORDER BY
    up.User_ID,
    up.Start_Date;
GO


/*============================================================
  REPORT 13: CHARITY CAMPAIGNS SUMMARY
  Collected amount is calculated from donations.
  It is NOT stored in CHARITY_CAMPAIGN.
============================================================*/

SELECT
    c.Campaign_ID,
    c.Title,
    cc.Name AS Campaign_Category,

    c.Target_Amount,

    ISNULL(SUM(d.Amount), 0) AS Collected_Amount,

    c.Target_Amount - ISNULL(SUM(d.Amount), 0)
        AS Remaining_Amount,

    CAST(
        100.0 * ISNULL(SUM(d.Amount), 0)
        / NULLIF(c.Target_Amount, 0)
        AS DECIMAL(7,2)
    ) AS Collection_Percentage,

    c.Status,
    c.Start_Date,
    c.End_Date

FROM CHARITY_CAMPAIGN c

INNER JOIN CAMPAIGN_CATEGORY cc
    ON c.Category_ID = cc.Category_ID

LEFT JOIN DONATION d
    ON c.Campaign_ID = d.Campaign_ID

GROUP BY
    c.Campaign_ID,
    c.Title,
    cc.Name,
    c.Target_Amount,
    c.Status,
    c.Start_Date,
    c.End_Date

ORDER BY Collection_Percentage DESC;
GO


/*============================================================
  REPORT 14: DONATIONS BY USER
  Total donations made by each user
============================================================*/

SELECT
    u.User_ID,
    u.Full_Name,

    COUNT(d.Donation_ID) AS Number_Of_Donations,

    ISNULL(SUM(d.Amount), 0) AS Total_Donated,

    MIN(d.Donation_Date) AS First_Donation,

    MAX(d.Donation_Date) AS Last_Donation

FROM [USER] u

LEFT JOIN DONATION d
    ON u.User_ID = d.User_ID

GROUP BY
    u.User_ID,
    u.Full_Name

ORDER BY Total_Donated DESC;
GO


/*============================================================
  REPORT 15: DONATIONS BY CAMPAIGN CATEGORY
  Administrative charity report
============================================================*/

SELECT
    cc.Category_ID,
    cc.Name AS Category_Name,

    COUNT(DISTINCT c.Campaign_ID) AS Total_Campaigns,

    COUNT(d.Donation_ID) AS Total_Donations,

    ISNULL(SUM(d.Amount), 0) AS Total_Collected

FROM CAMPAIGN_CATEGORY cc

LEFT JOIN CHARITY_CAMPAIGN c
    ON cc.Category_ID = c.Category_ID

LEFT JOIN DONATION d
    ON c.Campaign_ID = d.Campaign_ID

GROUP BY
    cc.Category_ID,
    cc.Name

ORDER BY Total_Collected DESC;
GO


/*============================================================
  REPORT 16: CAMPAIGN UPDATES
  Latest updates published for each campaign
============================================================*/

SELECT
    c.Campaign_ID,
    c.Title AS Campaign_Title,

    cu.Update_ID,
    cu.Content,
    cu.Posted_At,

    u.Full_Name AS Posted_By

FROM CHARITY_CAMPAIGN c

INNER JOIN CAMPAIGN_UPDATE cu
    ON c.Campaign_ID = cu.Campaign_ID

INNER JOIN [USER] u
    ON cu.PostedBy = u.User_ID

ORDER BY cu.Posted_At DESC;
GO


/*============================================================
  REPORT 17: MONTHLY DONATION STATISTICS
  Donation totals grouped by month
============================================================*/

SELECT
    YEAR(Donation_Date) AS Donation_Year,
    MONTH(Donation_Date) AS Donation_Month,

    COUNT(Donation_ID) AS Number_Of_Donations,

    SUM(Amount) AS Total_Donations

FROM DONATION

GROUP BY
    YEAR(Donation_Date),
    MONTH(Donation_Date)

ORDER BY
    Donation_Year DESC,
    Donation_Month DESC;
GO


/*============================================================
  REPORT 18: TOP DONORS
  Top 10 users according to total donations
============================================================*/

SELECT TOP 10
    u.User_ID,
    u.Full_Name,

    COUNT(d.Donation_ID) AS Donation_Count,

    SUM(d.Amount) AS Total_Donated

FROM [USER] u

INNER JOIN DONATION d
    ON u.User_ID = d.User_ID

GROUP BY
    u.User_ID,
    u.Full_Name

ORDER BY Total_Donated DESC;
GO


/*============================================================
  END OF REPORTS FILE
============================================================*/

PRINT 'All Zad Al-Muslim reports executed successfully.';
GO
