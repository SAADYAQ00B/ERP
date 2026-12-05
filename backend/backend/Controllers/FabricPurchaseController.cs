using Azure.Identity;
using backend.Data;
using backend.Models;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace backend.Controllers
{
	[ApiController]
	[Route("api/[controller]")]
	public class FabricPurchaseController : ControllerBase
	{
		private readonly appDb _context;
		public FabricPurchaseController(appDb context)
		{
			_context = context;
		}

		[HttpPost("POST")]
		public async Task<IActionResult> AddPurchase([FromBody] FabricPurchaseDto dto)
		{
			try {
				if (dto == null)
					return BadRequest(new { message = "Invalid Data" });

				

				var supplier = await _context.Suppliers.FirstOrDefaultAsync(s => s.Id == dto.SupplierId);
				if (supplier == null)
					return BadRequest(new { message = " Valid Supplier is Required" });

				bool uomExists = await _context.uom.AnyAsync(u => u.id == dto.UomId);
				if (!uomExists)
					return BadRequest(new { message = "Valid Uom is Required" });

				if (string.IsNullOrWhiteSpace(dto.FabricName))
					return BadRequest(new { message = "Fabric Name Is Required" });

				if (string.IsNullOrWhiteSpace(dto.Category))
					return BadRequest(new { message = "Fabric Category Is Required" });

				if (dto.TotalAmount <= 0)
					return BadRequest(new { message = "Total Amount Must be Greater than 0" });

				if (dto.Items == null || dto.Items.Count == 0)
					return BadRequest(new { message = "At least One Row Is Required" });

				foreach (var item in dto.Items)
				{
					if (string.IsNullOrWhiteSpace(item.Colour))
						return BadRequest(new { message = "Colour is Required" });

					if (item.Quantity <= 0)
						return BadRequest(new { message = "Quantity Must be Greater than 0" });

					if (item.SaleRate < 0)
						return BadRequest(new { message = "SaleRate Cannot be negative" });

					if (item.PurchaseRate < 0)
						return BadRequest(new { message = "Purchase Rate cannot be negative" });
				}

				bool duplicateColour = dto.Items
				.GroupBy(i => i.Colour.Trim().ToLower())
				.Any(g => g.Count() > 1);

				if (duplicateColour)
					return BadRequest(new { message = "Same Colour Is AddedMore Than Once" });

				var purchase = new FabricPurchase
				{
					SupplierId = dto.SupplierId,
					UomId = dto.UomId,
					FabricName = dto.FabricName.Trim(),
					Category = dto.Category.Trim(),
					TotalAmount = dto.TotalAmount,
					Type = dto.Type,
					PurcahseDate = DateTime.Now,
					Items = dto.Items.Select(i => new FabricPurchaseItem
					{
						Colour = i.Colour.Trim(),
						Quantity = i.Quantity,
						Size = i.Size,
						PurchaseRate = i.PurchaseRate,
						SaleRate = i.SaleRate
					}).ToList()
				};

				supplier.OpeningBalance += dto.TotalAmount;
				_context.FabricPurchases.Add(purchase);
				await _context.SaveChangesAsync();

				return Ok(new { message = "Fabric Stock Added Successfully", id = purchase.Id });
			}
			catch (Exception)
			{
				return StatusCode(500, new { message = "Something Went Wrong" });
			}
		}




		[HttpGet("GET")]
		public async Task<IActionResult> GetAll()
		{
			try {
				var list = await _context.FabricPurchases
				.AsNoTracking()
				.OrderByDescending(p => p.Id)
						.Select(p => new
						{
							p.Id,
							p.SupplierId,
							p.UomId,
							SupplierName = p.Supplier!.Name,
							p.FabricName,
							p.Category,
							Unit = p.Uom!.um,
							p.TotalAmount,
							p.Type,
							p.PurcahseDate,
							TotalQuantity = p.Items.Sum(i => i.Quantity),
							Colours = p.Items.Count,
							Items = p.Items.Select(i => new
							{
								i.Id,
								i.Colour,
								i.Size,
								i.Quantity,
								i.PurchaseRate,
								i.SaleRate
							}).ToList()
						})
						.ToListAsync();

				return Ok(list);
			}
			catch (Exception)
			{
				return StatusCode(500, new { message = "Could Not Load Fabric Purchases" });
			}
		}

		[HttpPut("Edit/{id}")]
		public async Task<IActionResult> EditPurchase(int id,[FromBody] FabricPurchaseDto dto)
		{
			try
			{
				if (dto == null)
					return BadRequest(new { message = "Invalid Data" });

				bool supplierExists = await _context.Suppliers.AnyAsync(s => s.Id == dto.SupplierId);
				if (!supplierExists)
					return BadRequest(new { message = " Valid Supplier is Required" });

				bool uomExists = await _context.uom.AnyAsync(u => u.id == dto.UomId);
				if (!uomExists)
					return BadRequest(new { message = "Valid Uom is Required" });

				if (string.IsNullOrWhiteSpace(dto.FabricName))
					return BadRequest(new { message = "Fabric Name Is Required" });

				if (string.IsNullOrWhiteSpace(dto.Category))
					return BadRequest(new { message = "Fabric Category Is Required" });

				if (dto.TotalAmount <= 0)
					return BadRequest(new { message = "Total Amount Must be Greater than 0" });

				if (dto.Items == null || dto.Items.Count == 0)
					return BadRequest(new { message = "At least One Row Is Required" });

				foreach (var item in dto.Items)
				{
					if (string.IsNullOrWhiteSpace(item.Colour))
						return BadRequest(new { message = "Colour is Required" });

					if (item.Quantity <= 0)
						return BadRequest(new { message = "Quantity Must be Greater than 0" });

					if (item.SaleRate < 0)
						return BadRequest(new { message = "SaleRate Cannot be negative" });

					if (item.PurchaseRate < 0)
						return BadRequest(new { message = "Purchase Rate cannot be negative" });
				}

				bool duplicateColour = dto.Items
				.GroupBy(i => i.Colour.Trim().ToLower())
				.Any(g => g.Count() > 1);

				if (duplicateColour)
					return BadRequest(new { message = "Same Colour Is AddedMore Than Once" });

				
				var purchase = await _context.FabricPurchases
					.Include(p => p.Items)
					.FirstOrDefaultAsync(p => p.Id == id);

				if (purchase == null)
					return NotFound(new { message = "Fabric Purchase Not Found" });

				var oldSupplier = await _context.Suppliers.FirstOrDefaultAsync(s => s.Id == purchase.SupplierId);
				var newSupplier = await _context.Suppliers.FirstOrDefaultAsync(s => s.Id == dto.SupplierId);

				if (newSupplier == null)
					return BadRequest(new { message = "Valid Supplier is Required" });

				if (oldSupplier != null)
					oldSupplier.OpeningBalance -= purchase.TotalAmount;

				newSupplier.OpeningBalance += dto.TotalAmount;

				purchase.SupplierId = dto.SupplierId;
				purchase.UomId = dto.UomId;
				purchase.FabricName = dto.FabricName.Trim();
				purchase.Category = dto.Category.Trim();
				purchase.TotalAmount = dto.TotalAmount;
				purchase.Type = dto.Type?.Trim();

				_context.RemoveRange(purchase.Items);

				purchase.Items = dto.Items.Select(i => new FabricPurchaseItem
				{
					Colour = i.Colour.Trim(),
					Quantity = i.Quantity,
					Size = i.Size?.Trim(),
					PurchaseRate = i.PurchaseRate,
					SaleRate = i.SaleRate
				}).ToList();


				await _context.SaveChangesAsync();

				return Ok(new { message = "Fabric Stock Updated Successfully", id = purchase.Id });
			}
			catch (Exception)
			{
				return StatusCode(500, new { message = "Something Went Wrong" });
			}
		}


		[HttpDelete("Delete/{id}")]
		public async Task<IActionResult> Deletestock(int id){
		try{
				var stockdelete = await _context.FabricPurchases
				.Include(p => p.Items)
				.FirstOrDefaultAsync(P => P.Id == id);
			if(stockdelete == null){
					return BadRequest(new { message = "Record Not Found" });
			}
				_context.RemoveRange(stockdelete.Items);
				_context.FabricPurchases.Remove(stockdelete);
				await _context.SaveChangesAsync();
				return Ok(new { message = "Fabric Delete Successfully!.." });
			}
			catch(Exception){
				return StatusCode(500, new { message = "Something Went Wrong" });
			}
		}
	}
}
