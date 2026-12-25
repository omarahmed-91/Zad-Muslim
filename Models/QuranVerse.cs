using System;
using System.Collections.Generic;

namespace ZadMuslim.Models;

public partial class QuranVerse
{
    public int ChapterNum { get; set; }

    public int VerseNum { get; set; }

    public string TextArabic { get; set; } = null!;

    public virtual QuranChapter ChapterNumNavigation { get; set; } = null!;

    public int? PageNum { get; set; }

    public virtual ICollection<ReadingSession> Sessions { get; set; } = new List<ReadingSession>();
}
