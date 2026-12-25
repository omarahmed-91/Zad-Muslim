using System;
using System.Collections.Generic;

namespace ZadMuslim.Models;

public partial class ReadingSession
{
    public int SessionId { get; set; }

    public int UserId { get; set; }

    public DateTime StartAt { get; set; }

    public DateTime? EndAt { get; set; }

    public virtual ICollection<SessionPage> SessionPages { get; set; } = new List<SessionPage>();

    public virtual User User { get; set; } = null!;

    public virtual ICollection<QuranVerse> QuranVerses { get; set; } = new List<QuranVerse>();
}
