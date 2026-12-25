using System;
using System.Collections.Generic;

namespace ZadMuslim.Models;

public partial class User
{
    public int UserId { get; set; }

    public string FullName { get; set; } = null!;

    public string Email { get; set; } = null!;

    public string PasswordHash { get; set; } = null!;
    public string Role { get; set; } = null!;

    public bool IsActive { get; set; }

    public virtual ICollection<CampaignUpdate> CampaignUpdates { get; set; } = new List<CampaignUpdate>();

    public virtual ICollection<Donation> Donations { get; set; } = new List<Donation>();

    public virtual ICollection<Favorite> Favorites { get; set; } = new List<Favorite>();

    public virtual ICollection<ReadingGoal> ReadingGoals { get; set; } = new List<ReadingGoal>();

    public virtual ICollection<ReadingSession> ReadingSessions { get; set; } = new List<ReadingSession>();

    public virtual ICollection<UserProgress> UserProgresses { get; set; } = new List<UserProgress>();

    public virtual ICollection<WorshipGoal> WorshipGoals { get; set; } = new List<WorshipGoal>();
}
