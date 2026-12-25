using System;
using System.Collections.Generic;

namespace ZadMuslim.Models;

public partial class UserProgress
{
    public int UserProgressId { get; set; }

    public int UserId { get; set; }

    public DateOnly StartDate { get; set; }

    public DateOnly EndDate { get; set; }

    public virtual User User { get; set; } = null!;
}
