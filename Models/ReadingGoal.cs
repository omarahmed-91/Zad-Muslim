using System;
using System.Collections.Generic;

namespace ZadMuslim.Models;

public partial class ReadingGoal
{
    public int ReadingId { get; set; }

    public int UserId { get; set; }

    public int DailyTarget { get; set; }

    public DateOnly StartDate { get; set; }

    public DateOnly? EndDate { get; set; }

    public virtual User User { get; set; } = null!;
}
