using SchoolApp.Common;
using SchoolApp.Model.Service;

namespace SchoolApp.MYSQL;

/// <summary>Data access for the Documents table.</summary>
public class DocumentRepository
{
    private const string Columns = @"Id, ApplicationId, DocKey, SectionKey, FileName, ContentType, SizeBytes,
        StorageKey, ReviewStatus, RejectReason, RejectRemarks, ReviewedByUserId, ReviewedAt, UploadedAt";

    public async Task<List<ApplicationDocument>> ListByApplicationAsync(Guid applicationId)
        => (await DapperConnection.QueryAsync<ApplicationDocument>(
            $"SELECT {Columns} FROM Documents WHERE ApplicationId = @ApplicationId ORDER BY UploadedAt",
            new { ApplicationId = applicationId })).ToList();

    public Task<ApplicationDocument?> GetAsync(Guid id, Guid applicationId)
        => DapperConnection.QuerySingleOrDefaultAsync<ApplicationDocument>(
            $"SELECT {Columns} FROM Documents WHERE Id = @Id AND ApplicationId = @ApplicationId",
            new { Id = id, ApplicationId = applicationId });

    public Task<ApplicationDocument?> GetByDocKeyAsync(Guid applicationId, string docKey)
        => DapperConnection.QuerySingleOrDefaultAsync<ApplicationDocument>(
            $"SELECT {Columns} FROM Documents WHERE ApplicationId = @ApplicationId AND DocKey = @DocKey",
            new { ApplicationId = applicationId, DocKey = docKey });

    public Task<ApplicationDocument?> GetByStorageKeyAsync(string storageKey)
        => DapperConnection.QuerySingleOrDefaultAsync<ApplicationDocument>(
            $"SELECT {Columns} FROM Documents WHERE StorageKey = @StorageKey", new { StorageKey = storageKey });

    public Task InsertAsync(ApplicationDocument d) => DapperConnection.ExecuteAsync(
        @"INSERT INTO Documents
            (Id, ApplicationId, DocKey, SectionKey, FileName, ContentType, SizeBytes, StorageKey,
             ReviewStatus, RejectReason, RejectRemarks, ReviewedByUserId, ReviewedAt, UploadedAt)
          VALUES
            (@Id, @ApplicationId, @DocKey, @SectionKey, @FileName, @ContentType, @SizeBytes, @StorageKey,
             @ReviewStatus, @RejectReason, @RejectRemarks, @ReviewedByUserId, @ReviewedAt, @UploadedAt)", d);

    public Task UpdateReviewAsync(ApplicationDocument d) => DapperConnection.ExecuteAsync(
        @"UPDATE Documents SET ReviewStatus = @ReviewStatus, RejectReason = @RejectReason,
            RejectRemarks = @RejectRemarks, ReviewedByUserId = @ReviewedByUserId, ReviewedAt = @ReviewedAt
          WHERE Id = @Id", d);

    public Task DeleteAsync(Guid id) => DapperConnection.ExecuteAsync(
        "DELETE FROM Documents WHERE Id = @Id", new { Id = id });
}
