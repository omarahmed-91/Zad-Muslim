using System;
using System.Collections.Generic;

namespace ZadMuslim.Models;

public partial class VwDhikrWithCategory
{
    public int DhikrId { get; set; }

    public string DhikrText { get; set; } = null!;

    public string? Source { get; set; }

    public int RepeatCount { get; set; }

    public int CategoryId { get; set; }

    public string CategoryName { get; set; } = null!;

    public string? CategoryDescription { get; set; }
}
