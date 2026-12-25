using System;
using System.Collections.Generic;

namespace ZadMuslim.Models;

public partial class VwQuranChapterVerse
{
    public int ChapterNum { get; set; }

    public string NameArabic { get; set; } = null!;

    public string NameEnglish { get; set; } = null!;

    public int VerseNum { get; set; }

    public string TextArabic { get; set; } = null!;
}
