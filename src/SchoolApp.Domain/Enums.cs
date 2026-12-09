namespace SchoolApp.Domain;

public enum AppRole
{
    Applicant,
    Officer,
    HeadOffice,
    Admin
}

public enum OfficeType
{
    Deo,
    Dpeo
}

public enum AreaType
{
    Rural,
    Urban
}

public enum ApplicationType
{
    New1To5,
    New6To8,
    AddStd,
    SeqStd
}

public enum ApplicationStatus
{
    Draft,
    PaymentPending,
    Submitted,
    Approved,
    Rejected,
    AppealSubmitted,
    AppealApproved,
    AppealRejected
}

public enum DocumentReviewStatus
{
    Pending,
    Approved,
    Rejected
}

public enum DecisionKind
{
    District,
    Appeal
}

public enum DecisionOutcome
{
    Approved,
    Rejected
}

public enum PaymentStatus
{
    Pending,
    Success,
    Failed
}
