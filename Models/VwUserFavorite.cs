using System;
using System.Collections.Generic;

namespace ZadMuslim.Models;

public partial class VwUserFavorite
{
    public int FavId { get; set; }

    public int UserId { get; set; }

    public string FullName { get; set; } = null!;

    public int DhikrId { get; set; }

    public string DhikrText { get; set; } = null!;

    public string? Source { get; set; }

    public int RepeatCount { get; set; }

    public string CategoryName { get; set; } = null!;
}
