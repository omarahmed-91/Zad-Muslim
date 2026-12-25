using ZadMuslim.Data;
using ZadMuslim.Services;

namespace ZadMuslim.Pages.Admin
{
    public class ProfileAdminModel : ProfilePageBase
    {
        public ProfileAdminModel(ZadDbContext db) : base(db) { }
    }
}