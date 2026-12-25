using System;
using System.Collections.Generic;

namespace ZadMuslim.Models;

public partial class CampaignUpdate
{
    public int UpdateId { get; set; }

    public int CampaignId { get; set; }

    public int PostedBy { get; set; }

    public string Content { get; set; } = null!;

    public DateTime PostedAt { get; set; }

    public virtual CharityCampaign Campaign { get; set; } = null!;

    public virtual User PostedByNavigation { get; set; } = null!;
}
