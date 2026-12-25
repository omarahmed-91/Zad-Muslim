USE ZadAlMuslimDB;
GO

   --1) عدد الصفوف في الdb
SELECT 'QURAN_CHAPTER'     AS TableName, COUNT(*) AS TotalRows FROM dbo.QURAN_CHAPTER
UNION ALL
SELECT 'QURAN_VERSE',                    COUNT(*)              FROM dbo.QURAN_VERSE
UNION ALL
SELECT 'CONTENT_CATEGORY',               COUNT(*)              FROM dbo.CONTENT_CATEGORY
UNION ALL
SELECT 'DHIKR',                          COUNT(*)              FROM dbo.DHIKR
UNION ALL
SELECT 'CAMPAIGN_CATEGORY',              COUNT(*)              FROM dbo.CAMPAIGN_CATEGORY
UNION ALL
SELECT 'CHARITY_CAMPAIGN',               COUNT(*)              FROM dbo.CHARITY_CAMPAIGN
UNION ALL
SELECT 'USER',                           COUNT(*)              FROM dbo.[USER]
UNION ALL
SELECT 'READING_GOAL',                   COUNT(*)              FROM dbo.READING_GOAL
UNION ALL
SELECT 'READING_SESSION',                COUNT(*)              FROM dbo.READING_SESSION
UNION ALL
SELECT 'SESSION_PAGE',                   COUNT(*)              FROM dbo.SESSION_PAGE
UNION ALL
SELECT 'WORSHIP_GOAL',                   COUNT(*)              FROM dbo.WORSHIP_GOAL
UNION ALL
SELECT 'FAVORITE (Adhkar)',              COUNT(*)              FROM dbo.FAVORITE
UNION ALL
SELECT 'DONATION',                       COUNT(*)              FROM dbo.DONATION;
GO

  --//2) users
SELECT *
FROM dbo.[USER]
ORDER BY 1 DESC;
GO

--//3) جلسات قراءة القرآن + الصفحات اللي اتقرت
SELECT TOP 50 *
FROM dbo.READING_SESSION
ORDER BY 1 DESC;

SELECT TOP 50 *
FROM dbo.SESSION_PAGE
ORDER BY 1 DESC;
GO

   --4)READING_GOAL
SELECT TOP 50 *
FROM dbo.READING_GOAL
ORDER BY 1 DESC;
GO

   --5)WORSHIP_GOAl
SELECT TOP 50 *
FROM dbo.WORSHIP_GOAL
ORDER BY 1 DESC;
GO

   --6)Adhkar (FAVORITE)
SELECT TOP 50 *
FROM dbo.FAVORITE
ORDER BY 1 DESC;
GO

   --7) Charity (DONATION)
SELECT TOP 50 *
FROM dbo.DONATION
ORDER BY 1 DESC;
GO
   --8)حملات التبرع 
SELECT *
FROM dbo.CHARITY_CAMPAIGN
ORDER BY 1;
GO