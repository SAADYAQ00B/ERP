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
				var query = _context.ProductItems.AsNoTracking()
					.Where(i => i.Product!.IsActive);

				if (supplierId.HasValue)
					query = query.Where(i => i.Product!.SupplierId == supplierId);

				var list = await query
					.Select(i => new
					{
						ProductId = i.ProductId,
						ItemId = i.Id,
						FabricName = i.Product!.FabricName,
						Category = i.Product.Category,
						Size = i.Size,
						Unit = i.Product.Uom!.um,
						SaleRate = i.SaleRate,
						Available = i.Quantity - (_context.SaleItems
							.Where(s => s.ProductItemId == i.Id)
							.Sum(s => (decimal?)s.Quantity) ?? 0)
					})
					.Where(x => x.Available > 0)
					.OrderBy(x => x.FabricName)
					.ThenBy(x => x.Size)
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
