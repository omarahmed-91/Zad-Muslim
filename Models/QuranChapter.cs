using System;
using System.Collections.Generic;

namespace ZadMuslim.Models;

public partial class QuranChapter
{
    public int ChapterNum { get; set; }

    public string NameArabic { get; set; } = null!;

    public string NameEnglish { get; set; } = null!;

    public virtual ICollection<QuranVerse> QuranVerses { get; set; } = new List<QuranVerse>();
}
