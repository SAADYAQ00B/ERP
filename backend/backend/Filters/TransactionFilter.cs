using System.Data;
using backend.Controllers;
using backend.Data;
using Microsoft.AspNetCore.Mvc.Filters;
using Microsoft.AspNetCore.Mvc.Infrastructure;
using Microsoft.EntityFrameworkCore;

namespace backend.Filters
{
	public class TransactionFilter : IAsyncActionFilter
	{
		private readonly appDb _context;
		public TransactionFilter(appDb context) => _context = context;

		public async Task OnActionExecutionAsync(ActionExecutingContext context, ActionExecutionDelegate next)
		{
			// Auth ko skip karein, warna failed login attempts rollback ho jayenge
			if (HttpMethods.IsGet(context.HttpContext.Request.Method) || context.Controller is AuthController)
			{
				await next();
				return;
			}

			await using var tx = await _context.Database.BeginTransactionAsync(IsolationLevel.Serializable);
			var done = await next();
			var status = (done.Result as IStatusCodeActionResult)?.StatusCode;

			if (done.Exception == null && (status == null || status < 400))
				await tx.CommitAsync();
		}
	}
}