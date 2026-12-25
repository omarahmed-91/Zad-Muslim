using System;
using System.Collections.Generic;

namespace ZadMuslim.Models;

public partial class VwCampaignDonationSummary
{
    public int CampaignId { get; set; }

    public string Title { get; set; } = null!;

    public string Status { get; set; } = null!;

    public decimal TargetAmount { get; set; }

    public string CategoryName { get; set; } = null!;

    public decimal? TotalDonations { get; set; }

    public int? DonationsCount { get; set; }
}
