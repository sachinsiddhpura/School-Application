using SchoolApp.Common;
using SchoolApp.Model.Service;

namespace SchoolApp.MYSQL;

/// <summary>Data access for the Payments table.</summary>
public class PaymentRepository
{
    private const string Columns = @"Id, ApplicationId, Amount, Method, Status, TransactionNo, ReceiptNo,
        BankRefNo, CinNo, CreatedAt, PaidAt";

    public async Task<List<Payment>> ListByApplicationAsync(Guid applicationId)
        => (await DapperConnection.QueryAsync<Payment>(
            $"SELECT {Columns} FROM Payments WHERE ApplicationId = @ApplicationId ORDER BY CreatedAt",
            new { ApplicationId = applicationId })).ToList();

    public Task InsertAsync(Payment p) => DapperConnection.ExecuteAsync(
        @"INSERT INTO Payments
            (Id, ApplicationId, Amount, Method, Status, TransactionNo, ReceiptNo, BankRefNo, CinNo, CreatedAt, PaidAt)
          VALUES
            (@Id, @ApplicationId, @Amount, @Method, @Status, @TransactionNo, @ReceiptNo, @BankRefNo, @CinNo, @CreatedAt, @PaidAt)", p);
}
