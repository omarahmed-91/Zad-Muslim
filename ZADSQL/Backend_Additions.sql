
USE ZadAlMuslimDB;
GO

/* 1. Enable / disable user accounts (Users Management page) */
IF COL_LENGTH('dbo.[USER]', 'Is_Active') IS NULL
    ALTER TABLE dbo.[USER] ADD Is_Active BIT NOT NULL
        CONSTRAINT DF_User_IsActive DEFAULT 1;
GO

/* 2. Active / Inactive Dhikr (Adhkar Admin page) */
IF COL_LENGTH('dbo.DHIKR', 'Is_Active') IS NULL
    ALTER TABLE dbo.DHIKR ADD Is_Active BIT NOT NULL
        CONSTRAINT DF_Dhikr_IsActive DEFAULT 1;
GO

/* 3. Optional description for the daily goals (Home page) */
IF COL_LENGTH('dbo.WORSHIP_GOAL', 'Description') IS NULL
    ALTER TABLE dbo.WORSHIP_GOAL ADD Description NVARCHAR(200) NULL;
GO

/* 4. Quran pages visited in a reading session (Quran page statistics) */
IF OBJECT_ID('dbo.SESSION_PAGE', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.SESSION_PAGE (
        Session_ID   INT NOT NULL,
        Chapter_Num  INT NOT NULL,
        Page_Num     INT NOT NULL,
        CONSTRAINT PK_Session_Page PRIMARY KEY (Session_ID, Chapter_Num, Page_Num),
        CONSTRAINT FK_SP_Session FOREIGN KEY (Session_ID)
            REFERENCES dbo.READING_SESSION(Session_ID) ON DELETE CASCADE,
        CONSTRAINT CK_SP_Page CHECK (Page_Num BETWEEN 1 AND 604)
    );
END
GO

PRINT 'Backend additions applied successfully.';
GO