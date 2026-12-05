using backend.Data;
using backend.Models;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace backend.Controllers
{
[ApiController]
[Route("api/[controller]")]
	public class PosController : ControllerBase
	{
		private readonly appDb _context;

		public PosController(appDb context) 
		{
		_context = context;
		}

		[HttpGet("POS")]
		public async Task<IActionResult> GetPos([FromQuery] int? supplierId)
		{
			try
			{
				var query = _context.FabricPurchaseItems
				.AsNoTracking();

				if(supplierId.HasValue) 
				{
				query = query.Where(i => i.FabricPurchase!.SupplierId == supplierId);
				}

				var list = await query
				.Select(i => new
				{
				PurchaseId = i.FabricPurchaseId,
				ItemId = i.Id,
				FabricName = i.FabricPurchase!.FabricName,
				Category = i.FabricPurchase!.Category,
				Colour = i.Colour,
				Unit = i.FabricPurchase!.Uom!.um,
				SaleRate= i.SaleRate,
				Available = i.Quantity -
					(_context.SaleItems
					.Where(s => s.FabricPurchaseItemId == i.Id)
					.Sum(s => (decimal?)s.Quantity)?? 0)
				})
					.Where(x => x.Available >0)
					.OrderBy(x => x.FabricName)
					.ThenBy(x => x.Colour)
					.ToListAsync();

				return Ok(list);
			}
			catch (Exception)
			{
				return StatusCode(500, new { message = "Could Not Load Products" });
			}
		}
	}
}
