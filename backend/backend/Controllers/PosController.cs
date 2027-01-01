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

				var soldMap = await _context.SaleItems.AsNoTracking()
	.GroupBy(s => s.ProductItemId)
	.Select(g => new { g.Key, Sold = g.Sum(x => x.Quantity) })
	.ToDictionaryAsync(x => x.Key, x => x.Sold);

				var items = await query
					.Select(i => new
					{
						ProductId = i.ProductId,
						ItemId = i.Id,
						FabricName = i.Product!.FabricName,
						Category = i.Product.Category,
						Size = i.Size,
						Unit = i.Product.Uom != null ? i.Product.Uom.um : "",
						SaleRate = i.SaleRate,
						i.Quantity
					})
					.ToListAsync();

				var list = items
					.Select(i => new
					{
						i.ProductId,
						i.ItemId,
						i.FabricName,
						i.Category,
						i.Size,
						i.Unit,
						i.SaleRate,
						Available = i.Quantity - soldMap.GetValueOrDefault(i.ItemId)
					})
					.Where(x => x.Available > 0)
					.OrderBy(x => x.FabricName)
					.ThenBy(x => x.Size)
					.ToList();

				return Ok(list);
			}
			catch (Exception)
			{
				return StatusCode(500, new { message = "Could Not Load Products" });
			}
		}
	}
}
