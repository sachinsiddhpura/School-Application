namespace SchoolApp.Domain;

public enum AppRole
{
    Applicant,
    Officer,
    HeadOffice,
    Admin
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

/// <summary>A form dropdown that an admin can edit without a code change, via MasterOption.</summary>
public enum MasterOptionType
{
    Medium,
    Category,
    Act,
    DocRejectReason,
    /// <summary>An office applications can be routed to (e.g. DEO, DPEO, or any office an admin
    /// adds) - which one handles Urban vs. Rural is set separately, via OfficeRoutingRule.</summary>
    Office
}
