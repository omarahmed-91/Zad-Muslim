using System;
using System.Collections.Generic;

namespace ZadMuslim.Models;

public partial class CharityCampaign
{
    public int CampaignId { get; set; }

    public string Title { get; set; } = null!;

    public string? Description { get; set; }

    public decimal TargetAmount { get; set; }

    public string Status { get; set; } = null!;

    public DateOnly StartDate { get; set; }

    public DateOnly EndDate { get; set; }

    public int CategoryId { get; set; }

    public virtual ICollection<CampaignUpdate> CampaignUpdates { get; set; } = new List<CampaignUpdate>();

    public virtual CampaignCategory Category { get; set; } = null!;

    public virtual ICollection<Donation> Donations { get; set; } = new List<Donation>();
}
