using System;
using System.Collections.Generic;

namespace ZadMuslim.Models;

public partial class Dhikr
{
    public int DhikrId { get; set; }

    public string Text { get; set; } = null!;

    public string? Source { get; set; }

    public int RepeatCount { get; set; }

    public int CategoryId { get; set; }

    public bool IsActive { get; set; }

    public virtual ContentCategory Category { get; set; } = null!;

    public virtual ICollection<Favorite> Favorites { get; set; } = new List<Favorite>();
}
