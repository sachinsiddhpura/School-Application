using Amazon.S3;
using Amazon.S3.Model;
using Microsoft.Extensions.Options;

namespace SchoolApp.Infrastructure.Storage;

public class S3DocumentStorageService : IDocumentStorageService
{
    private readonly AmazonS3Client _client;
    private readonly AmazonS3Client _presignClient;
    private readonly S3DocumentStorageOptions _options;

    public S3DocumentStorageService(IOptions<S3DocumentStorageOptions> options)
    {
        _options = options.Value;
        _client = new AmazonS3Client(_options.AccessKey, _options.SecretKey, new AmazonS3Config
        {
            ServiceURL = _options.ServiceUrl,
            ForcePathStyle = _options.ForcePathStyle,
            AuthenticationRegion = _options.Region
        });
        // Presigned URLs sign the Host header, so they must be built against whichever endpoint
        // the browser will actually call - see PublicServiceUrl's doc comment.
        _presignClient = new AmazonS3Client(_options.AccessKey, _options.SecretKey, new AmazonS3Config
        {
            ServiceURL = _options.PublicServiceUrl ?? _options.ServiceUrl,
            ForcePathStyle = _options.ForcePathStyle,
            AuthenticationRegion = _options.Region
        });
    }

    public string BuildObjectKey(Guid applicationId, string docKey, string fileName)
        => $"applications/{applicationId:N}/{docKey}/{Guid.NewGuid():N}-{fileName}";

    public Task<Uri> GetUploadUrlAsync(string objectKey, string contentType, TimeSpan expiry, CancellationToken ct = default)
    {
        var request = new GetPreSignedUrlRequest
        {
            BucketName = _options.BucketName,
            Key = objectKey,
            Verb = HttpVerb.PUT,
            Expires = DateTime.UtcNow.Add(expiry),
            ContentType = contentType
        };
        return Task.FromResult(new Uri(_presignClient.GetPreSignedURL(request)));
    }

    public Task<Uri> GetDownloadUrlAsync(string objectKey, TimeSpan expiry, CancellationToken ct = default)
    {
        var request = new GetPreSignedUrlRequest
        {
            BucketName = _options.BucketName,
            Key = objectKey,
            Verb = HttpVerb.GET,
            Expires = DateTime.UtcNow.Add(expiry)
        };
        return Task.FromResult(new Uri(_presignClient.GetPreSignedURL(request)));
    }

    public async Task DeleteAsync(string objectKey, CancellationToken ct = default)
    {
        await _client.DeleteObjectAsync(new DeleteObjectRequest { BucketName = _options.BucketName, Key = objectKey }, ct);
    }
}
