using SchoolApp.Common;

namespace SchoolApp.Model.Service;

public class Payment
{
    public Guid Id { get; set; }
    public Guid ApplicationId { get; set; }

    public decimal Amount { get; set; }
    public string Method { get; set; } = string.Empty; // upi / card / netbanking
    public PaymentStatus Status { get; set; } = PaymentStatus.Pending;

    public string TransactionNo { get; set; } = string.Empty;
    public string? ReceiptNo { get; set; }
    public string? BankRefNo { get; set; }
    public string? CinNo { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime? PaidAt { get; set; }
}
