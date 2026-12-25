using System;
using System.Collections.Generic;

namespace ZadMuslim.Models;

public partial class Favorite
{
    public int FavId { get; set; }

    public int UserId { get; set; }

    public int DhikrId { get; set; }

    public virtual Dhikr Dhikr { get; set; } = null!;

    public virtual User User { get; set; } = null!;
}
