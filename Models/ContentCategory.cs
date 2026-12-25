using System;
using System.Collections.Generic;

namespace ZadMuslim.Models;

public partial class ContentCategory
{
    public int CategoryId { get; set; }

    public string Name { get; set; } = null!;

    public string? Description { get; set; }

    public virtual ICollection<Dhikr> Dhikrs { get; set; } = new List<Dhikr>();
}
