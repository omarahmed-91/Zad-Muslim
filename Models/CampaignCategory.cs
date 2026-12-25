using System;
using System.Collections.Generic;

namespace ZadMuslim.Models;

public partial class CampaignCategory
{
    public int CategoryId { get; set; }

    public string Name { get; set; } = null!;

    public string? Description { get; set; }

    public virtual ICollection<CharityCampaign> CharityCampaigns { get; set; } = new List<CharityCampaign>();
}
