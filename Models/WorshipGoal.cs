using System;
using System.Collections.Generic;

namespace ZadMuslim.Models;

public partial class WorshipGoal
{
    public int WorshipId { get; set; }

    public int UserId { get; set; }

    public string Title { get; set; } = null!;

    public string Status { get; set; } = null!;

    public DateOnly StartDate { get; set; }

    public DateOnly? EndDate { get; set; }

    public string? Description { get; set; }

    public virtual User User { get; set; } = null!;
}
