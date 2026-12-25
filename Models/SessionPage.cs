using System;
using System.Collections.Generic;

namespace ZadMuslim.Models;

public partial class SessionPage
{
    public int SessionId { get; set; }

    public int ChapterNum { get; set; }

    public int PageNum { get; set; }

    public virtual ReadingSession Session { get; set; } = null!;
}
