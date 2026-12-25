USE master;
GO

IF DB_ID(N'ZadAlMuslimDB') IS NOT NULL
BEGIN
    ALTER DATABASE ZadAlMuslimDB SET SINGLE_USER WITH ROLLBACK IMMEDIATE;
    DROP DATABASE ZadAlMuslimDB;
END
GO

CREATE DATABASE ZadAlMuslimDB;
GO

USE ZadAlMuslimDB;
GO

/*1.USER */
CREATE TABLE [USER] (
    User_ID        INT IDENTITY(1,1) PRIMARY KEY,
    Full_Name      NVARCHAR(100)  NOT NULL,
    Email          NVARCHAR(150)  NOT NULL,
    Password_Hash  VARBINARY(64)  NOT NULL,          -- hashed, never plain text
    Role           VARCHAR(10)    NOT NULL DEFAULT 'User',
    CONSTRAINT UQ_User_Email UNIQUE (Email),
    CONSTRAINT CK_User_Role  CHECK (Role IN ('User','Admin'))
);
GO

/*2.QURAN_CHAPTER*/
CREATE TABLE QURAN_CHAPTER (
    Chapter_Num    INT PRIMARY KEY,
    Name_Arabic    NVARCHAR(50)  NOT NULL,
    Name_English   NVARCHAR(50)  NOT NULL,
    CONSTRAINT CK_Chapter_Num CHECK (Chapter_Num BETWEEN 1 AND 114)
);
GO

/*3. QURAN_VERSE (weak entity)*/
CREATE TABLE QURAN_VERSE (
    Chapter_Num    INT           NOT NULL,
    Verse_Num      INT           NOT NULL,
    Text_Arabic    NVARCHAR(MAX) NOT NULL,
    CONSTRAINT PK_Quran_Verse PRIMARY KEY (Chapter_Num, Verse_Num),
    CONSTRAINT FK_Verse_Chapter FOREIGN KEY (Chapter_Num)
        REFERENCES QURAN_CHAPTER(Chapter_Num),
    CONSTRAINT CK_Verse_Num CHECK (Verse_Num >= 1)
);
GO

/* 4.CONTENT_CATEGORY*/
CREATE TABLE CONTENT_CATEGORY (
    Category_ID    INT IDENTITY(1,1) PRIMARY KEY,
    Name           NVARCHAR(100) NOT NULL,
    Description    NVARCHAR(300) NULL
);
GO

/*5. DHIKR*/
CREATE TABLE DHIKR (
    Dhikr_ID       INT IDENTITY(1,1) PRIMARY KEY,
    Text           NVARCHAR(MAX) NOT NULL,
    Source         NVARCHAR(200) NULL,
    Repeat_Count   INT           NOT NULL DEFAULT 1,
    Category_ID    INT           NOT NULL,
    CONSTRAINT FK_Dhikr_Category FOREIGN KEY (Category_ID)
        REFERENCES CONTENT_CATEGORY(Category_ID),
    CONSTRAINT CK_Dhikr_Repeat CHECK (Repeat_Count >= 1)
);
GO

/*6. FAVORITE*/
CREATE TABLE FAVORITE (
    Fav_ID         INT IDENTITY(1,1) PRIMARY KEY,
    User_ID        INT NOT NULL,
    Dhikr_ID       INT NOT NULL,
    CONSTRAINT FK_Fav_User  FOREIGN KEY (User_ID)  REFERENCES [USER](User_ID),
    CONSTRAINT FK_Fav_Dhikr FOREIGN KEY (Dhikr_ID) REFERENCES DHIKR(Dhikr_ID),
    CONSTRAINT UQ_Fav_User_Dhikr UNIQUE (User_ID, Dhikr_ID)
);
GO

/*7.READING_GOAl*/
CREATE TABLE READING_GOAL (
    Reading_ID     INT IDENTITY(1,1) PRIMARY KEY,
    User_ID        INT  NOT NULL,
    Daily_Target   INT  NOT NULL,                    -- pages per day
    Start_Date     DATE NOT NULL,
    End_Date       DATE NULL,
    CONSTRAINT FK_RGoal_User FOREIGN KEY (User_ID) REFERENCES [USER](User_ID),
    CONSTRAINT CK_RGoal_Target CHECK (Daily_Target > 0),
    CONSTRAINT CK_RGoal_Dates  CHECK (End_Date IS NULL OR End_Date >= Start_Date)
);
GO

/*8.READING_SESSION*/
CREATE TABLE READING_SESSION (
    Session_ID     INT IDENTITY(1,1) PRIMARY KEY,
    User_ID        INT       NOT NULL,
    Start_At       DATETIME2 NOT NULL,
    End_At         DATETIME2 NULL,
    CONSTRAINT FK_Session_User FOREIGN KEY (User_ID) REFERENCES [USER](User_ID),
    CONSTRAINT CK_Session_Time CHECK (End_At IS NULL OR End_At >= Start_At)
);
GO

/*9. SESSION_VERSE*/
CREATE TABLE SESSION_VERSE (
    Session_ID     INT NOT NULL,
    Chapter_Num    INT NOT NULL,
    Verse_Num      INT NOT NULL,
    CONSTRAINT PK_Session_Verse PRIMARY KEY (Session_ID, Chapter_Num, Verse_Num),
    CONSTRAINT FK_SV_Session FOREIGN KEY (Session_ID)
        REFERENCES READING_SESSION(Session_ID) ON DELETE CASCADE,
    CONSTRAINT FK_SV_Verse FOREIGN KEY (Chapter_Num, Verse_Num)
        REFERENCES QURAN_VERSE(Chapter_Num, Verse_Num)
);
GO

/*10. WORSHIP_GOAL*/
CREATE TABLE WORSHIP_GOAL (
    Worship_ID     INT IDENTITY(1,1) PRIMARY KEY,
    User_ID        INT           NOT NULL,
    Title          NVARCHAR(150) NOT NULL,           -- e.g. Pray Duha daily
    Status         VARCHAR(15)   NOT NULL DEFAULT 'In Progress',
    Start_Date     DATE          NOT NULL,
    End_Date       DATE          NULL,
    CONSTRAINT FK_WGoal_User FOREIGN KEY (User_ID) REFERENCES [USER](User_ID),
    CONSTRAINT CK_WGoal_Status CHECK (Status IN ('In Progress','Completed')),
    CONSTRAINT CK_WGoal_Dates  CHECK (End_Date IS NULL OR End_Date >= Start_Date)
);
GO

/*11. USER_PROGRESS*/
CREATE TABLE USER_PROGRESS (
    User_Progress_ID INT IDENTITY(1,1) PRIMARY KEY,
    User_ID          INT  NOT NULL,
    Start_Date       DATE NOT NULL,
    End_Date         DATE NOT NULL,
    CONSTRAINT FK_Progress_User FOREIGN KEY (User_ID) REFERENCES [USER](User_ID),
    CONSTRAINT CK_Progress_Dates CHECK (End_Date >= Start_Date)
);
GO

/*13. CAMPAIGN_CATEGORY (before CHARITY_CAMPAIGN)*/
CREATE TABLE CAMPAIGN_CATEGORY (
    Category_ID    INT IDENTITY(1,1) PRIMARY KEY,
    Name           NVARCHAR(100) NOT NULL,
    Description    NVARCHAR(300) NULL
);
GO

/*12.CHARITY_CAMPAIGN*/
CREATE TABLE CHARITY_CAMPAIGN (
    Campaign_ID    INT IDENTITY(1,1) PRIMARY KEY,
    Title          NVARCHAR(150)  NOT NULL,
    Description    NVARCHAR(500)  NULL,
    Target_Amount  DECIMAL(12,2)  NOT NULL,
    Status         VARCHAR(15)    NOT NULL DEFAULT 'Pending',
    Start_Date     DATE           NOT NULL,
    End_Date       DATE           NOT NULL,
    Category_ID    INT            NOT NULL,
    CONSTRAINT FK_Campaign_Category FOREIGN KEY (Category_ID)
        REFERENCES CAMPAIGN_CATEGORY(Category_ID),
    CONSTRAINT CK_Campaign_Target CHECK (Target_Amount > 0),
    CONSTRAINT CK_Campaign_Status CHECK (Status IN ('Pending','Active','Completed')),
    CONSTRAINT CK_Campaign_Dates  CHECK (End_Date >= Start_Date)
);
GO

/*14.DONATION*/
CREATE TABLE DONATION (
    Donation_ID    INT IDENTITY(1,1) PRIMARY KEY,
    User_ID        INT           NOT NULL,
    Campaign_ID    INT           NOT NULL,
    Amount         DECIMAL(12,2) NOT NULL,
    Status         VARCHAR(15)   NOT NULL DEFAULT 'Recorded',
    Donation_Date  DATETIME2     NOT NULL DEFAULT SYSDATETIME(),
    CONSTRAINT FK_Donation_User     FOREIGN KEY (User_ID)     REFERENCES [USER](User_ID),
    CONSTRAINT FK_Donation_Campaign FOREIGN KEY (Campaign_ID) REFERENCES CHARITY_CAMPAIGN(Campaign_ID),
    CONSTRAINT CK_Donation_Amount CHECK (Amount > 0)
);
GO

/*15.CAMPAIGN_UPDATE*/
CREATE TABLE CAMPAIGN_UPDATE (
    Update_ID      INT IDENTITY(1,1) PRIMARY KEY,
    Campaign_ID    INT            NOT NULL,
    PostedBy       INT            NOT NULL,
    Content        NVARCHAR(1000) NOT NULL,
    Posted_At      DATETIME2      NOT NULL DEFAULT SYSDATETIME(),
    CONSTRAINT FK_Update_Campaign FOREIGN KEY (Campaign_ID) REFERENCES CHARITY_CAMPAIGN(Campaign_ID),
    CONSTRAINT FK_Update_User     FOREIGN KEY (PostedBy)    REFERENCES [USER](User_ID)
);
GO

/*Check: should return15 */
SELECT COUNT(*) AS Tables_Created
FROM INFORMATION_SCHEMA.TABLES
WHERE TABLE_TYPE = 'BASE TABLE';
GO