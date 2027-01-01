using backend.Data;
using backend.Models;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace backend.Controllers
{
	[ApiController]
	[Route("api/[controller]")]
	public class ProductController : ControllerBase
	{

		private readonly appDb _context;

		public ProductController(appDb context) 
		{ 
		_context = context; 
		}

		[HttpPost("POST")]
		public async Task<IActionResult> AddPurchase([FromBody] ProductDto dto)
		{
			try
			{
				if (dto == null)
					return BadRequest(new { message = "Invalid Data" });

				var supplier = await _context.Suppliers.FirstOrDefaultAsync(s => s.Id == dto.SupplierId);
				if (supplier == null)
					return BadRequest(new { message = "Valid Supplier is Required" });

				if (!supplier.IsActive)
					return BadRequest(new { message = "Supplier Is Deactivated" });

				bool uomExists = await _context.uom.AnyAsync(u => u.id == dto.UomId);
				if (!uomExists)
					return BadRequest(new { message = "Valid Uom is Required" });

				if (string.IsNullOrWhiteSpace(dto.FabricName))
					return BadRequest(new { message = "Product Name Is Required" });

				if (string.IsNullOrWhiteSpace(dto.Category))
					return BadRequest(new { message = "Product Category Is Required" });

				if (dto.Items == null || dto.Items.Count == 0)
					return BadRequest(new { message = "At least One Row Is Required" });

				foreach (var item in dto.Items)
				{
					if (item.Quantity <= 0)
						return BadRequest(new { message = "Quantity Must be Greater than 0" });

					if (item.SaleRate < 0)
						return BadRequest(new { message = "SaleRate Cannot be negative" });

					if (item.PurchaseRate < 0)
						return BadRequest(new { message = "Purchase Rate cannot be negative" });
				}

				if (dto.Items.Any(i => string.IsNullOrWhiteSpace(i.Size)))
					return BadRequest(new { message = "Size Is Required" });

				if (dto.Items.GroupBy(i => i.Size.Trim().ToLower()).Any(g => g.Count() > 1))
					return BadRequest(new { message = "Same Size Is Added More Than Once" });

				decimal totalAmount = dto.Items.Sum(i => i.Quantity * i.PurchaseRate);
				if (totalAmount <= 0)
					return BadRequest(new { message = "Total Amount Must be Greater than 0" });

				var purchase = new Product
				{
					SupplierId = dto.SupplierId,
					UomId = dto.UomId,
					FabricName = dto.FabricName.Trim(),
					Category = dto.Category.Trim(),
					TotalAmount = totalAmount,
					Type = dto.Type?.Trim(),
					PurcahseDate = DateTime.Now,
					Items = dto.Items.Select(i => new ProductItem
					{
						Quantity = i.Quantity,
						Size = i.Size.Trim(),
						PurchaseRate = i.PurchaseRate,
						SaleRate = i.SaleRate
					}).ToList()
				};

				supplier.OpeningBalance += totalAmount;
				_context.Products.Add(purchase);
				await _context.SaveChangesAsync();

				return Ok(new { message = "Product Added Successfully", id = purchase.Id });
			}
			catch (Exception)
			{
				return StatusCode(500, new { message = "Something Went Wrong" });
			}
		}


		[HttpGet("GET")]
		public async Task<IActionResult> GetAll([FromQuery] string status = "active")
		{
			try
			{
				var query = _context.Products.AsNoTracking();
				if (status == "active") query = query.Where(p => p.IsActive);
				else if (status == "deactive") query = query.Where(p => !p.IsActive);

				
				var soldMap = await _context.SaleItems.AsNoTracking()
					.GroupBy(s => s.ProductItemId)
					.Select(g => new { g.Key, Sold = g.Sum(x => x.Quantity) })
					.ToDictionaryAsync(x => x.Key, x => x.Sold);

			
				var products = await query
					.OrderByDescending(p => p.Id)
					.Select(p => new
					{
						p.Id,
						p.IsActive,
						p.SupplierId,
						p.UomId,
						SupplierName = p.Supplier != null ? p.Supplier.Name : "",
						p.FabricName,
						p.Category,
						Unit = p.Uom != null ? p.Uom.um : "",
						p.TotalAmount,
						p.Type,
						p.PurcahseDate,
						Items = p.Items.Select(i => new
						{
							i.Id,
							i.Size,
							i.Quantity,
							i.PurchaseRate,
							i.SaleRate
						}).ToList()
					})
					.ToListAsync();

				
				var list = products.Select(p => new
				{
					p.Id,
					p.IsActive,
					p.SupplierId,
					p.UomId,
					p.SupplierName,
					p.FabricName,
					p.Category,
					p.Unit,
					p.TotalAmount,
					p.Type,
					p.PurcahseDate,
					TotalQuantity = p.Items.Sum(i => i.Quantity),
					Colours = p.Items.Count,
					Items = p.Items.Select(i => new
					{
						i.Id,
						i.Size,
						i.Quantity,
						i.PurchaseRate,
						i.SaleRate,
						Remaining = i.Quantity - soldMap.GetValueOrDefault(i.Id)
					}).ToList()
				}).ToList();

				return Ok(list);
			}
			catch (Exception)
			{
				return StatusCode(500, new { message = "Could Not Load Products Purchases" });
			}
		}

		[HttpPut("Edit/{id}")]
		public async Task<IActionResult> EditPurchase(int id, [FromBody] ProductDto dto)
		{
			try
			{
				if (dto == null)
					return BadRequest(new { message = "Invalid Data" });

				bool uomExists = await _context.uom.AnyAsync(u => u.id == dto.UomId);
				if (!uomExists)
					return BadRequest(new { message = "Valid Uom is Required" });

				if (string.IsNullOrWhiteSpace(dto.FabricName))
					return BadRequest(new { message = "Product Name Is Required" });

				if (string.IsNullOrWhiteSpace(dto.Category))
					return BadRequest(new { message = "Product Category Is Required" });

				if (dto.Items == null || dto.Items.Count == 0)
					return BadRequest(new { message = "At least One Row Is Required" });

				foreach (var item in dto.Items)
				{
					if (item.Quantity <= 0)
						return BadRequest(new { message = "Quantity Must be Greater than 0" });

					if (item.SaleRate < 0)
						return BadRequest(new { message = "SaleRate Cannot be negative" });

					if (item.PurchaseRate < 0)
						return BadRequest(new { message = "Purchase Rate cannot be negative" });
				}

				if (dto.Items.Any(i => string.IsNullOrWhiteSpace(i.Size)))
					return BadRequest(new { message = "Size Is Required" });

				if (dto.Items.GroupBy(i => i.Size.Trim().ToLower()).Any(g => g.Count() > 1))
					return BadRequest(new { message = "Same Size Is Added More Than Once" });

				decimal totalAmount = dto.Items.Sum(i => i.Quantity * i.PurchaseRate);
				if (totalAmount <= 0)
					return BadRequest(new { message = "Total Amount Must be Greater than 0" });

				var purchase = await _context.Products
					.Include(p => p.Items)
					.FirstOrDefaultAsync(p => p.Id == id);

				if (purchase == null)
					return NotFound(new { message = "Products Not Found" });

				var oldSupplier = await _context.Suppliers.FirstOrDefaultAsync(s => s.Id == purchase.SupplierId);
				var newSupplier = await _context.Suppliers.FirstOrDefaultAsync(s => s.Id == dto.SupplierId);

				if (newSupplier == null)
					return BadRequest(new { message = "Valid Supplier is Required" });

				if (dto.SupplierId != purchase.SupplierId && !newSupplier.IsActive)
					return BadRequest(new { message = "Supplier Is Deactivated" });

				var ids = purchase.Items.Select(i => i.Id).ToList();
				var soldMap = await _context.SaleItems
					.Where(s => ids.Contains(s.ProductItemId))
					.GroupBy(s => s.ProductItemId)
					.Select(g => new { Id = g.Key, Sold = g.Sum(x => x.Quantity) })
					.ToDictionaryAsync(x => x.Id, x => x.Sold);

				foreach (var old in purchase.Items.Where(o => !dto.Items.Any(n => n.Id == o.Id)).ToList())
				{
					if (soldMap.ContainsKey(old.Id))
						return BadRequest(new { message = $"{old.Size} Has Sales, So It Cannot Be Removed" });
					_context.ProductItems.Remove(old);
				}

				foreach (var n in dto.Items)
				{
					var item = purchase.Items.FirstOrDefault(o => n.Id > 0 && o.Id == n.Id);
					if (item == null)
					{
						item = new ProductItem();
						purchase.Items.Add(item);
					}
					else if (n.Quantity < soldMap.GetValueOrDefault(item.Id))
						return BadRequest(new { message = $"{item.Size}: Quantity Cannot Be Less Than Sold" });

					item.Size = n.Size.Trim();
					item.Quantity = n.Quantity;
					item.PurchaseRate = n.PurchaseRate;
					item.SaleRate = n.SaleRate;
				}

				if (oldSupplier != null)
					oldSupplier.OpeningBalance -= purchase.TotalAmount;

				newSupplier.OpeningBalance += totalAmount;

				purchase.SupplierId = dto.SupplierId;
				purchase.UomId = dto.UomId;
				purchase.FabricName = dto.FabricName.Trim();
				purchase.Category = dto.Category.Trim();
				purchase.TotalAmount = totalAmount;
				purchase.Type = dto.Type?.Trim();

				await _context.SaveChangesAsync();

				return Ok(new { message = "Product Stock Updated Successfully", id = purchase.Id });
			}
			catch (Exception)
			{
				return StatusCode(500, new { message = "Something Went Wrong" });
			}
		}

		[HttpDelete("Delete/{id}")]
		public async Task<IActionResult> Deletestock(int id)
		{
			try
			{
				var stockdelete = await _context.Products
					.Include(p => p.Items)
					.FirstOrDefaultAsync(p => p.Id == id);

				if (stockdelete == null)
				{
					return NotFound(new { message = "Record Not Found" });
				}

				var itemIds = stockdelete.Items.Select(i => i.Id).ToList();
				if (await _context.SaleItems.AnyAsync(s => itemIds.Contains(s.ProductItemId)))
				{
					return BadRequest(new { message = "Product Has Sales, So It Cannot Be Deleted" });
				}

				var supplier = await _context.Suppliers.FindAsync(stockdelete.SupplierId);
				if (supplier != null)
				{
					supplier.OpeningBalance -= stockdelete.TotalAmount;
				}

				_context.ProductItems.RemoveRange(stockdelete.Items);
				_context.Products.Remove(stockdelete);
				await _context.SaveChangesAsync();

				return Ok(new { message = "Product Deleted Successfully" });
			}
			catch (Exception)
			{
				return StatusCode(500, new { message = "Something Went Wrong" });
			}
		}

		[HttpPut("Deactivate/{id}")]
		public async Task<IActionResult> Deactivate(int id)
		{

			try
			{
				var purchase = await _context.Products.Include(p => p.Items).FirstOrDefaultAsync(p => p.Id == id);
				if (purchase == null)
					return NotFound(new { message = "Product Not Found" });

				var itemsIds = purchase.Items.Select(i => i.Id).ToList();
				var soldMap = await _context.SaleItems
				.Where(s => itemsIds.Contains(s.ProductItemId))
				.GroupBy(s => s.ProductItemId)
				.Select(g => new { Id = g.Key, Sold = g.Sum(x => x.Quantity) })
				.ToDictionaryAsync(x => x.Id, x => x.Sold);

				var left = purchase.Items.FirstOrDefault(i => i.Quantity - soldMap.GetValueOrDefault(i.Id) > 0);
				if (left != null)
					return BadRequest(new { message = $"{left.Size} Still Has Stock: {left.Quantity - soldMap.GetValueOrDefault(left.Id)}" });

				purchase.IsActive = false;
				await _context.SaveChangesAsync();
				return Ok(new { message = "Product Deactivated" });
			}
			catch (Exception)
			{
				return StatusCode(500, new { message = "Something Went Wrong" });
			}
		}

		[HttpPut("Activate/{id}")]

		public async Task<IActionResult> Activate(int id)
		{

			try
			{
				var purchase = await _context.Products.FindAsync(id);
				if (purchase == null) return NotFound(new { message = "Product Not Found" });

				purchase.IsActive = true;
				await _context.SaveChangesAsync();
				return Ok(new { message = "Product Activated" });
			}
			catch (Exception)
			{
				return StatusCode(500, new { message = "Something Went Wrong" });
			}

		}

	}
}
