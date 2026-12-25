using Microsoft.AspNetCore.Mvc;

using Microsoft.AspNetCore.Mvc.RazorPages;

using Microsoft.Data.SqlClient;

using System.Data;



namespace ZadMuslim.Pages.Admin

{

    [IgnoreAntiforgeryToken]

    public class adhkar_adminModel : PageModel

    {

        private readonly IConfiguration _configuration;



        private string ConnectionString =>

            _configuration.GetConnectionString("DefaultConnection")

            ?? throw new InvalidOperationException(

                "Connection string 'DefaultConnection' was not found.");



        public adhkar_adminModel(IConfiguration configuration)

        {

            _configuration = configuration;

        }



        public List<CategoryItem> Categories { get; private set; } = new();

        public List<DhikrItem> InitialAdhkar { get; private set; } = new();



        public int TotalCount => InitialAdhkar.Count;

        public int ActiveCount => InitialAdhkar.Count(d => d.IsActive);

        public int InactiveCount => InitialAdhkar.Count(d => !d.IsActive);



        public async Task OnGetAsync()

        {

            await LoadCategoriesAsync();

            InitialAdhkar = await FetchAdhkarAsync();

        }



        private async Task LoadCategoriesAsync()

        {

            Categories.Clear();

            await using var connection = new SqlConnection(ConnectionString);

            await connection.OpenAsync();


            const string sql = @"

                SELECT Category_ID, [Name]

                FROM dbo.CONTENT_CATEGORY

                ORDER BY [Name];";



            await using var command = new SqlCommand(sql, connection);

            await using var reader = await command.ExecuteReaderAsync();



            while (await reader.ReadAsync())

            {

                Categories.Add(new CategoryItem

                {

                    Id = reader.GetInt32(0),

                    Name = reader.GetString(1)

                });

            }

        }



        private async Task<List<DhikrItem>> FetchAdhkarAsync()

        {

            var result = new List<DhikrItem>();



            await using var connection = new SqlConnection(ConnectionString);

            await connection.OpenAsync();



            const string sql = @"

                SELECT

                    d.Dhikr_ID,

                    d.[Text],

                    d.Source,

                    d.Repeat_Count,

                    d.Category_ID,

                    c.[Name] AS Category_Name,

                    d.Is_Active

                FROM dbo.DHIKR AS d

                INNER JOIN dbo.CONTENT_CATEGORY AS c

                    ON c.Category_ID = d.Category_ID

                ORDER BY d.Dhikr_ID DESC;";



            await using var command = new SqlCommand(sql, connection);

            await using var reader = await command.ExecuteReaderAsync();



            while (await reader.ReadAsync())

            {

                result.Add(new DhikrItem

                {

                    Id = reader.GetInt32(0),

                    Text = reader.GetString(1),

                    Source = reader.IsDBNull(2) ? "" : reader.GetString(2),

                    RepeatCount = reader.GetInt32(3),

                    CategoryId = reader.GetInt32(4),

                    Category = reader.GetString(5),

                    IsActive = reader.GetBoolean(6)

                });

            }



            return result;

        }



        // GET /Admin/adhkar_admin?handler=List

        public async Task<IActionResult> OnGetListAsync()

        {

            var result = await FetchAdhkarAsync();

            return new JsonResult(result);

        }



        // POST /Admin/adhkar_admin?handler=Save (Add or Edit Dhikr)

        public async Task<IActionResult> OnPostSaveAsync(

            [FromForm] int? id,

            [FromForm] string text,

            [FromForm] int categoryId,

            [FromForm] int repeatCount,

            [FromForm] string? source,

            [FromForm] bool isActive)

        {

            text = (text ?? "").Trim();

            source = string.IsNullOrWhiteSpace(source) ? null : source.Trim();



            if (text.Length == 0 || categoryId <= 0 || repeatCount < 1)

            {

                return new JsonResult(new

                {

                    success = false,

                    message = "Please enter valid Dhikr information."

                })

                { StatusCode = 400 };

            }



            await using var connection = new SqlConnection(ConnectionString);

            await connection.OpenAsync();



            if (id.HasValue && id.Value > 0)

            {

                const string updateSql = @"

                    UPDATE dbo.DHIKR

                    SET

                        [Text] = @Text,

                        Category_ID = @Category_ID,

                        Repeat_Count = @Repeat_Count,

                        Source = @Source,

                        Is_Active = @Is_Active

                    WHERE Dhikr_ID = @Dhikr_ID;";



                await using var command = new SqlCommand(updateSql, connection);

                AddDhikrParameters(command, text, categoryId, repeatCount, source, isActive);

                command.Parameters.Add("@Dhikr_ID", SqlDbType.Int).Value = id.Value;



                if (await command.ExecuteNonQueryAsync() == 0)

                {

                    return new JsonResult(new { success = false, message = "Dhikr was not found." })

                    { StatusCode = 404 };

                }

            }

            else

            {

                const string insertSql = @"

                    INSERT INTO dbo.DHIKR ([Text], Category_ID, Repeat_Count, Source, Is_Active)

                    VALUES (@Text, @Category_ID, @Repeat_Count, @Source, @Is_Active);";



                await using var command = new SqlCommand(insertSql, connection);

                AddDhikrParameters(command, text, categoryId, repeatCount, source, isActive);

                await command.ExecuteNonQueryAsync();

            }



            return new JsonResult(new { success = true, message = "Dhikr saved successfully." });

        }



        // POST /Admin/adhkar_admin?handler=Toggle

        public async Task<IActionResult> OnPostToggleAsync([FromForm] int id)

        {

            await using var connection = new SqlConnection(ConnectionString);

            await connection.OpenAsync();



            const string sql = @"

                UPDATE dbo.DHIKR

                SET Is_Active = CASE WHEN Is_Active = 1 THEN 0 ELSE 1 END

                WHERE Dhikr_ID = @Id;";



            await using var command = new SqlCommand(sql, connection);

            command.Parameters.Add("@Id", SqlDbType.Int).Value = id;



            if (await command.ExecuteNonQueryAsync() == 0)

            {

                return new JsonResult(new { success = false, message = "Dhikr was not found." })

                { StatusCode = 404 };

            }



            return new JsonResult(new { success = true, message = "Dhikr status updated." });

        }



        // POST /Admin/adhkar_admin?handler=Delete (Safely removes favorites referencing this Dhikr first)

        public async Task<IActionResult> OnPostDeleteAsync([FromForm] int id)

        {

            await using var connection = new SqlConnection(ConnectionString);

            await connection.OpenAsync();

            await using var tx = (SqlTransaction)await connection.BeginTransactionAsync();



            try

            {

                const string deleteFavsSql = "DELETE FROM dbo.FAVORITE WHERE Dhikr_ID = @Id;";

                await using (var favCmd = new SqlCommand(deleteFavsSql, connection, tx))

                {

                    favCmd.Parameters.Add("@Id", SqlDbType.Int).Value = id;

                    await favCmd.ExecuteNonQueryAsync();

                }



                const string deleteDhikrSql = "DELETE FROM dbo.DHIKR WHERE Dhikr_ID = @Id;";

                await using var cmd = new SqlCommand(deleteDhikrSql, connection, tx);

                cmd.Parameters.Add("@Id", SqlDbType.Int).Value = id;



                if (await cmd.ExecuteNonQueryAsync() == 0)

                {

                    await tx.RollbackAsync();

                    return new JsonResult(new { success = false, message = "Dhikr was not found." })

                    { StatusCode = 404 };

                }



                await tx.CommitAsync();

                return new JsonResult(new { success = true, message = "Dhikr deleted successfully." });

            }

            catch (Exception ex)

            {

                await tx.RollbackAsync();

                return new JsonResult(new { success = false, message = ex.Message }) { StatusCode = 500 };

            }

        }



        private static void AddDhikrParameters(

            SqlCommand command,

            string text,

            int categoryId,

            int repeatCount,

            string? source,

            bool isActive)

        {

            command.Parameters.Add("@Text", SqlDbType.NVarChar, -1).Value = text;

            command.Parameters.Add("@Category_ID", SqlDbType.Int).Value = categoryId;

            command.Parameters.Add("@Repeat_Count", SqlDbType.Int).Value = repeatCount;

            command.Parameters.Add("@Source", SqlDbType.NVarChar, 200).Value = (object?)source ?? DBNull.Value;

            command.Parameters.Add("@Is_Active", SqlDbType.Bit).Value = isActive;

        }



        public class CategoryItem

        {
            public int Id { get; set; }

            public string Name { get; set; } = "";

        }



        public class DhikrItem

        {
            public int Id { get; set; }

            public string Text { get; set; } = "";

            public string Source { get; set; } = "";

            public int RepeatCount { get; set; }

            public int CategoryId { get; set; }

            public string Category { get; set; } = "";

            public bool IsActive { get; set; }

        }

    }

}

