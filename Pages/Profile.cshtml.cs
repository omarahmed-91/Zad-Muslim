using ZadMuslim.Data;
using ZadMuslim.Services;

namespace ZadMuslim.Pages
{
    public class ProfileModel : ProfilePageBase
    {
        public ProfileModel(ZadDbContext db) : base(db) { }
    }
}