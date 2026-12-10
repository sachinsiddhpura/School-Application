using Microsoft.AspNetCore.Mvc;

namespace SchoolApp.Web.Controllers;

/// <summary>
/// Serves the one shared "applications list" page at each role's home route. Which applications
/// it shows, and whether the "new application" cards appear, is decided client-side (dashboard.js)
/// from the JWT session - the actual access control is enforced server-side by ApplicationsController.
/// </summary>
public class PortalController : Controller
{
    [Route("/dashboard")]
    public IActionResult Dashboard() => View("Index");

    [Route("/officer")]
    public IActionResult Officer() => View("Index");

    [Route("/headoffice")]
    public IActionResult HeadOffice() => View("Index");

    [Route("/admin")]
    public IActionResult Admin() => View("Admin");

    [Route("/apply")]
    public IActionResult Apply() => View("Apply");

    [Route("/payment")]
    public IActionResult Payment() => View("Payment");

    [Route("/application")]
    public IActionResult Application() => View("Application");

    [Route("/certificate")]
    public IActionResult Certificate() => View("Certificate");

    [Route("/receipt")]
    public IActionResult Receipt() => View("Receipt");
}
