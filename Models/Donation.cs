using System;
using System.Collections.Generic;

namespace ZadMuslim.Models;

public partial class Donation
{
    public int DonationId { get; set; }

    public int UserId { get; set; }

    public int CampaignId { get; set; }

    public decimal Amount { get; set; }

    public string Status { get; set; } = null!;

    public DateTime DonationDate { get; set; }

    public virtual CharityCampaign Campaign { get; set; } = null!;

    public virtual User User { get; set; } = null!;
}
