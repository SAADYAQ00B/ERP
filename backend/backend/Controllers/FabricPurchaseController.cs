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
		public FabricPurchaseController(appDb context) => _context = context;

		private IActionResult Fail(string message) => BadRequest(new { message });
		private IActionResult Done(string message) => Ok(new { message });

		// Stock = khareeda - diya + supplier se wapas - fabric supplier ko wapas
		private async Task<decimal> Stock(FabricPurchaseItem item)
		{
			var issued = await _context.FabricIssues
				.Where(x => x.FabricPurchaseItemId == item.Id).SumAsync(x => x.Quantity);
			var back = await _context.FabricReturns
				.Where(x => x.FabricPurchaseItemId == item.Id && x.FabricIssueId != null).SumAsync(x => x.Quantity);
			var sentBack = await _context.FabricReturns
				.Where(x => x.FabricPurchaseItemId == item.Id && x.FabricIssueId == null).SumAsync(x => x.Quantity);
			return item.Quantity - issued + back - sentBack;
		}

		private Task<decimal> Returned(int issueId) => _context.FabricReturns
			.Where(x => x.FabricIssueId == issueId).SumAsync(x => x.Quantity);

		private async Task<string?> Validate(FabricPurchaseDto dto)
		{
			if (dto == null) return "Invalid Data";
			if (!await _context.uom.AnyAsync(u => u.id == dto.UomId)) return "Valid Uom is Required";
			if (string.IsNullOrWhiteSpace(dto.FabricName)) return "Fabric Name Is Required";
			if (string.IsNullOrWhiteSpace(dto.Category)) return "Fabric Category Is Required";
			if (dto.Items == null || dto.Items.Count == 0) return "At least One Row Is Required";
			if (dto.Items.Any(i => string.IsNullOrWhiteSpace(i.Colour))) return "Colour is Required";
			if (dto.Items.Any(i => i.Quantity <= 0)) return "Quantity Must be Greater than 0";
			if (dto.Items.Any(i => i.PurchaseRate == null || i.PurchaseRate <= 0))
				return "Purchase Rate Must be Greater than 0";
			if (dto.Items.GroupBy(i => i.Colour.Trim().ToLower()).Any(g => g.Count() > 1))
				return "Same Colour Is Added More Than Once";
			return null;
		}

		// ---------- PURCHASE ----------

		[HttpPost("POST")]
		public async Task<IActionResult> AddPurchase([FromBody] FabricPurchaseDto dto)
		{
			var error = await Validate(dto);
			if (error != null) return Fail(error);

			var fabricSupplier = await _context.FabricSupplier.FindAsync(dto.FabricSupplierId);
			if (fabricSupplier == null) return Fail("Valid FabricSupplier is Required");

			if (!fabricSupplier.IsActive) return Fail("Fabric Supplier Is Deactivated");

			// Server side auto-calculation 
			var totalAmount = dto.Items.Sum(i => i.Quantity * i.PurchaseRate!.Value);

			var purchase = new FabricPurchase
			{
				FabricSupplierId = dto.FabricSupplierId,
				UomId = dto.UomId,
				FabricName = dto.FabricName.Trim(),
				Category = dto.Category.Trim(),
				TotalAmount = totalAmount,
				Type = dto.Type?.Trim(),
				Items = dto.Items.Select(i => new FabricPurchaseItem
				{
					Colour = i.Colour.Trim(),
					Quantity = i.Quantity,
					Size = i.Size?.Trim(),
					PurchaseRate = i.PurchaseRate
				}).ToList()
			};

			fabricSupplier.OpeningBalance += totalAmount;
			_context.FabricPurchases.Add(purchase);
			await _context.SaveChangesAsync();
			return Ok(new { message = "Fabric Stock Added Successfully", id = purchase.Id });
		}

		[HttpGet("GET")]
		public async Task<IActionResult> GetAll([FromQuery] string status = "active")
		{
			try
			{
				var query = _context.FabricPurchases.AsNoTracking();
				if (status == "active") query = query.Where(p => p.IsActive);
				else if (status == "deactive") query = query.Where(p => !p.IsActive);

				// 1. Pehle totals ek hi dafa GroupBy se nikal lo (NO nested subqueries!)
				var issuedMap = await _context.FabricIssues.AsNoTracking()
					.GroupBy(x => x.FabricPurchaseItemId)
					.Select(g => new { g.Key, Qty = g.Sum(x => x.Quantity) })
					.ToDictionaryAsync(x => x.Key, x => x.Qty);

				var retSupMap = await _context.FabricReturns.AsNoTracking()
					.Where(x => x.FabricIssueId != null)
					.GroupBy(x => x.FabricPurchaseItemId)
					.Select(g => new { g.Key, Qty = g.Sum(x => x.Quantity) })
					.ToDictionaryAsync(x => x.Key, x => x.Qty);

				var retFabMap = await _context.FabricReturns.AsNoTracking()
					.Where(x => x.FabricIssueId == null)
					.GroupBy(x => x.FabricPurchaseItemId)
					.Select(g => new { g.Key, Qty = g.Sum(x => x.Quantity) })
					.ToDictionaryAsync(x => x.Key, x => x.Qty);

				// 2. Ab simple flat query se purchases + items le aao
				var purchases = await query
					.OrderByDescending(p => p.Id)
					.Select(p => new
					{
						p.Id,
						p.IsActive,
						p.FabricSupplierId,
						p.UomId,
						SupplierName = p.FabricSupplier != null ? p.FabricSupplier.Name : "",
						p.FabricName,
						p.Category,
						Unit = p.Uom != null ? p.Uom.um : "",
						p.TotalAmount,
						p.Type,
						p.PurcahseDate,
						Items = p.Items.Select(i => new
						{
							i.Id,
							i.Colour,
							i.Size,
							i.Quantity,
							i.PurchaseRate
						}).ToList()
					})
					.ToListAsync();

				// 3. Memory mein instant Dictionary lookup (0.1 ms!)
				var list = purchases.Select(p => new
				{
					p.Id,
					p.IsActive,
					p.FabricSupplierId,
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
					Items = p.Items.Select(i =>
					{
						var issued = issuedMap.GetValueOrDefault(i.Id);
						var returnedBySupplier = retSupMap.GetValueOrDefault(i.Id);
						var returnedToFabricSupplier = retFabMap.GetValueOrDefault(i.Id);
						return new
						{
							i.Id,
							i.Colour,
							i.Size,
							i.Quantity,
							i.PurchaseRate,
							Issued = issued,
							ReturnedBySupplier = returnedBySupplier,
							ReturnedToFabricSupplier = returnedToFabricSupplier,
							Remaining = i.Quantity - issued + returnedBySupplier - returnedToFabricSupplier
						};
					}).ToList()
				}).ToList();

				return Ok(list);
			}
			catch (Exception)
			{
				return StatusCode(500, new { message = "Could Not Load Fabric Purchases" });
			}
		}

		[HttpPut("Edit/{id}")]
		public async Task<IActionResult> EditPurchase(int id, [FromBody] FabricPurchaseDto dto)
		{
			var error = await Validate(dto);
			if (error != null) return Fail(error);

			var purchase = await _context.FabricPurchases.Include(p => p.Items).FirstOrDefaultAsync(p => p.Id == id);
			if (purchase == null) return NotFound(new { message = "Fabric Purchase Not Found" });

			var oldSupplier = await _context.FabricSupplier.FindAsync(purchase.FabricSupplierId);
			var newSupplier = await _context.FabricSupplier.FindAsync(dto.FabricSupplierId);
			if (newSupplier == null) return Fail("Valid FabricSupplier is Required");

			if (dto.FabricSupplierId != purchase.FabricSupplierId && !newSupplier.IsActive)
				return Fail("Fabric Supplier Is Deactivated");

			var allItemIds = purchase.Items.Select(i => i.Id).ToList();

			// FIX #1: Vendor return ke baad vendor change karna BLOCK karo!
			if (dto.FabricSupplierId != purchase.FabricSupplierId &&
				await _context.FabricReturns.AnyAsync(r => allItemIds.Contains(r.FabricPurchaseItemId) && r.FabricIssueId == null))
			{
				return Fail("Vendor Cannot Be Changed After Returning Fabric. Delete Its Return First");
			}

			foreach (var old in purchase.Items.Where(o => !dto.Items.Any(n => n.Id == o.Id)).ToList())
			{
				if (await _context.FabricIssues.AnyAsync(x => x.FabricPurchaseItemId == old.Id) ||
					await _context.FabricReturns.AnyAsync(x => x.FabricPurchaseItemId == old.Id))
					return Fail($"{old.Colour} Has Issue Or Return, So It Cannot Be Removed");
				_context.FabricPurchaseItems.Remove(old);
			}

			foreach (var n in dto.Items)
			{
				var item = purchase.Items.FirstOrDefault(o => n.Id > 0 && o.Id == n.Id);
				if (item == null)
				{
					item = new FabricPurchaseItem();
					purchase.Items.Add(item);
				}
				else
				{
					var used = item.Quantity - await Stock(item);
					if (n.Quantity < used) return Fail($"{item.Colour}: Quantity Cannot Be Less Than {used}");

					
					var hasVendorReturn = await _context.FabricReturns
						.AnyAsync(r => r.FabricPurchaseItemId == item.Id && r.FabricIssueId == null);
					if (hasVendorReturn && n.PurchaseRate != item.PurchaseRate)
						return Fail($"{item.Colour}: Purchase Rate Cannot Change After Return To Vendor");
				}

				item.Colour = n.Colour.Trim();
				item.Quantity = n.Quantity;
				item.Size = n.Size?.Trim();
				item.PurchaseRate = n.PurchaseRate;
			}

			// Server side auto-calculation 
			var totalAmount = dto.Items.Sum(i => i.Quantity * i.PurchaseRate!.Value);

			if (oldSupplier != null) oldSupplier.OpeningBalance -= purchase.TotalAmount;
			newSupplier.OpeningBalance += totalAmount;

			purchase.FabricSupplierId = dto.FabricSupplierId;
			purchase.UomId = dto.UomId;
			purchase.FabricName = dto.FabricName.Trim();
			purchase.Category = dto.Category.Trim();
			purchase.TotalAmount = totalAmount;
			purchase.Type = dto.Type?.Trim();

			await _context.SaveChangesAsync();
			return Done("Fabric Stock Updated Successfully");
		}

		[HttpDelete("Delete/{id}")]
		public async Task<IActionResult> Deletestock(int id)
		{
			var purchase = await _context.FabricPurchases.Include(p => p.Items).FirstOrDefaultAsync(p => p.Id == id);
			if (purchase == null) return Fail("Record Not Found");

			var ids = purchase.Items.Select(i => i.Id).ToList();
			if (await _context.FabricIssues.AnyAsync(x => ids.Contains(x.FabricPurchaseItemId)) ||
				await _context.FabricReturns.AnyAsync(x => ids.Contains(x.FabricPurchaseItemId)))
				return Fail("Fabric Has Issue Or Return, So It Cannot Be Deleted");

			var fabricSupplier = await _context.FabricSupplier.FindAsync(purchase.FabricSupplierId);
			if (fabricSupplier != null) fabricSupplier.OpeningBalance -= purchase.TotalAmount;

			_context.FabricPurchases.Remove(purchase);
			await _context.SaveChangesAsync();
			return Done("Fabric Delete Successfully");
		}

		[HttpPut("Deactivate/{id}")]
		public async Task<IActionResult> Deactivate(int id)
		{
			var purchase = await _context.FabricPurchases.Include(p => p.Items).FirstOrDefaultAsync(p => p.Id == id);
			if (purchase == null) return NotFound(new { message = "Fabric Not Found" });

			foreach (var item in purchase.Items)
			{
				var stock = await Stock(item);
				if (stock > 0) return Fail($"{item.Colour} Still Has Stock: {stock}");
			}

			purchase.IsActive = false;
			await _context.SaveChangesAsync();
			return Done("Fabric Deactivated");
		}

		[HttpPut("Activate/{id}")]
		public async Task<IActionResult> Activate(int id)
		{
			var purchase = await _context.FabricPurchases.FindAsync(id);
			if (purchase == null) return NotFound(new { message = "Fabric Not Found" });

			purchase.IsActive = true;
			await _context.SaveChangesAsync();
			return Done("Fabric Activated");
		}

		// ---------- SUPPLIER KO FABRIC DENA ----------

		[HttpPost("Issue")]
		public async Task<IActionResult> Issue([FromBody] FabricIssueDto dto)
		{
			var supplier = await _context.Suppliers.FindAsync(dto.SupplierId);
			if (supplier == null || !supplier.IsActive) return Fail("Valid Supplier Is Required");

			var item = await _context.FabricPurchaseItems.FindAsync(dto.FabricPurchaseItemId);
			if (item == null) return Fail("Valid Fabric Is Required");
			if (dto.Quantity <= 0 || dto.Rate <= 0) return Fail("Quantity And Rate Must Be Greater Than 0");

			var stock = await Stock(item);
			if (dto.Quantity > stock) return Fail($"Not Enough Stock. Available: {stock}");

			_context.FabricIssues.Add(new FabricIssue
			{
				SupplierId = dto.SupplierId,
				FabricPurchaseItemId = item.Id,
				Quantity = dto.Quantity,
				Rate = dto.Rate
			});
			await _context.SaveChangesAsync();
			return Done("Fabric Issued, Waiting For Approval");
		}

		[HttpGet("Issues")]
		public async Task<IActionResult> Issues([FromQuery] int? supplierId)
		{
			try
			{
				var retByIssue = await _context.FabricReturns.AsNoTracking()
					.Where(r => r.FabricIssueId != null)
					.GroupBy(r => r.FabricIssueId!.Value)
					.Select(g => new { g.Key, Qty = g.Sum(r => r.Quantity) })
					.ToDictionaryAsync(x => x.Key, x => x.Qty);

				var list = await _context.FabricIssues.AsNoTracking()
					.Where(x => supplierId == null || x.SupplierId == supplierId)
					.OrderByDescending(x => x.Id)
					.Select(x => new
					{
						x.Id,
						x.SupplierId,
						SupplierName = x.Supplier != null ? x.Supplier.Name : "",
						x.FabricPurchaseItemId,
						FabricName = x.FabricPurchaseItem != null && x.FabricPurchaseItem.FabricPurchase != null
							? x.FabricPurchaseItem.FabricPurchase.FabricName : "",
						Colour = x.FabricPurchaseItem != null ? x.FabricPurchaseItem.Colour : "",
						x.Quantity,
						x.Rate,
						x.IsApproved,
						x.Date
					})
					.ToListAsync();

				return Ok(list.Select(x =>
				{
					var returned = retByIssue.GetValueOrDefault(x.Id);
					return new
					{
						x.Id,
						x.SupplierId,
						x.SupplierName,
						x.FabricPurchaseItemId,
						x.FabricName,
						x.Colour,
						x.Quantity,
						Returned = returned,
						x.Rate,
						x.IsApproved,
						x.Date,
						Amount = (x.Quantity - returned) * x.Rate
					};
				}));
			}
			catch (Exception)
			{
				return StatusCode(500, new { message = "Could Not Load Fabric Issues" });
			}
		}

		[HttpPut("Issue/Approve/{id}")]
		public async Task<IActionResult> Approve(int id)
		{
			var issue = await _context.FabricIssues.FindAsync(id);
			if (issue == null) return NotFound(new { message = "Record Not Found" });
			if (issue.IsApproved) return Fail("Already Approved");

			var supplier = await _context.Suppliers.FindAsync(issue.SupplierId);
			if (supplier == null) return Fail("Supplier Not Found");

			supplier.OpeningBalance -= (issue.Quantity - await Returned(id)) * issue.Rate;
			issue.IsApproved = true;
			await _context.SaveChangesAsync();
			return Done("Approved, Amount Deducted From Supplier");
		}

		[HttpPut("Issue/Edit/{id}")]
		public async Task<IActionResult> EditIssue(int id, [FromBody] FabricIssueDto dto)
		{
			var issue = await _context.FabricIssues.FindAsync(id);
			if (issue == null) return NotFound(new { message = "Record Not Found" });
			if (dto.Quantity <= 0 || dto.Rate <= 0) return Fail("Quantity And Rate Must Be Greater Than 0");

			var returned = await Returned(id);
			if (returned > 0 && dto.Rate != issue.Rate) return Fail("Rate Cannot Change After Return");
			if (dto.Quantity < returned) return Fail($"Quantity Cannot Be Less Than Returned: {returned}");

			var item = await _context.FabricPurchaseItems.FindAsync(issue.FabricPurchaseItemId);
			var available = await Stock(item!) + issue.Quantity;
			if (dto.Quantity > available) return Fail($"Not Enough Stock. Available: {available}");

			if (issue.IsApproved)
			{
				var supplier = await _context.Suppliers.FindAsync(issue.SupplierId);
				supplier!.OpeningBalance += (issue.Quantity - returned) * issue.Rate
					- (dto.Quantity - returned) * dto.Rate;
			}

			issue.Quantity = dto.Quantity;
			issue.Rate = dto.Rate;
			await _context.SaveChangesAsync();
			return Done("Updated Successfully");
		}

		[HttpDelete("Issue/Delete/{id}")]
		public async Task<IActionResult> DeleteIssue(int id)
		{
			var issue = await _context.FabricIssues.FindAsync(id);
			if (issue == null) return NotFound(new { message = "Record Not Found" });
			if (await Returned(id) > 0) return Fail("Delete Its Return First");

			if (issue.IsApproved)
			{
				var supplier = await _context.Suppliers.FindAsync(issue.SupplierId);
				supplier!.OpeningBalance += issue.Quantity * issue.Rate;
			}

			_context.FabricIssues.Remove(issue);
			await _context.SaveChangesAsync();
			return Done("Deleted Successfully");
		}

		// ---------- WAPSI ----------

		[HttpPost("Return")]
		public async Task<IActionResult> Return([FromBody] FabricReturnDto dto)
		{
			if (dto.Quantity <= 0) return Fail("Quantity Must Be Greater Than 0");

			var record = new FabricReturn
			{
				FabricIssueId = dto.FabricIssueId,
				Quantity = dto.Quantity,
				Reason = dto.Reason?.Trim()
			};

			if (dto.FabricIssueId != null) // supplier se wapas aaya
			{
				var issue = await _context.FabricIssues.FindAsync(dto.FabricIssueId.Value);
				if (issue == null) return Fail("Issue Record Not Found");

				var left = issue.Quantity - await Returned(issue.Id);
				if (dto.Quantity > left) return Fail($"Only {left} Can Be Returned");

				record.FabricPurchaseItemId = issue.FabricPurchaseItemId;
				record.Rate = issue.Rate;

				if (issue.IsApproved)
				{
					var supplier = await _context.Suppliers.FindAsync(issue.SupplierId);
					supplier!.OpeningBalance += dto.Quantity * issue.Rate;
				}
			}
			else // fabric supplier ko wapas
			{
				var item = await _context.FabricPurchaseItems.Include(i => i.FabricPurchase)
					.FirstOrDefaultAsync(i => i.Id == dto.FabricPurchaseItemId);
				if (item == null || item.FabricPurchase == null) return Fail("Valid Fabric Is Required");

				if (item.PurchaseRate == null || item.PurchaseRate <= 0)
					return Fail("Set Purchase Rate In Edit First Before Returning To Fabric Supplier");

				var stock = await Stock(item);
				if (dto.Quantity > stock) return Fail($"Not Enough Stock. Available: {stock}");

				var fabricSupplier = await _context.FabricSupplier.FindAsync(item.FabricPurchase.FabricSupplierId);
				if (fabricSupplier == null) return Fail("Fabric Supplier Not Found");

				record.FabricPurchaseItemId = item.Id;
				record.Rate = item.PurchaseRate.Value;
				fabricSupplier.OpeningBalance -= dto.Quantity * record.Rate;
			}

			_context.FabricReturns.Add(record);
			await _context.SaveChangesAsync();
			return Done("Return Saved Successfully");
		}

		[HttpGet("Returns")]
		public async Task<IActionResult> Returns()
		{
			var list = await _context.FabricReturns.AsNoTracking()
				.OrderByDescending(x => x.Id)
				.Select(x => new
				{
					x.Id,
					x.FabricIssueId,
					x.FabricPurchaseItemId,
					x.FabricPurchaseItem!.FabricPurchase!.FabricName,
					x.FabricPurchaseItem.Colour,
					Name = x.FabricIssueId != null
						? x.FabricIssue!.Supplier!.Name
						: x.FabricPurchaseItem.FabricPurchase.FabricSupplier!.Name,
					Direction = x.FabricIssueId != null ? "From Supplier" : "To Fabric Supplier",
					x.Quantity,
					x.Rate,
					Amount = x.Quantity * x.Rate,
					x.Reason,
					x.Date
				})
				.ToListAsync();

			return Ok(list);
		}

		// Ghalat wapsi ko delete karke dobara entry karein
		[HttpDelete("Return/Delete/{id}")]
		public async Task<IActionResult> DeleteReturn(int id)
		{
			var record = await _context.FabricReturns.FindAsync(id);
			if (record == null) return NotFound(new { message = "Record Not Found" });

			var item = await _context.FabricPurchaseItems.Include(i => i.FabricPurchase)
				.FirstOrDefaultAsync(i => i.Id == record.FabricPurchaseItemId);
			var amount = record.Quantity * record.Rate;

			if (record.FabricIssueId != null)
			{
				if (await Stock(item!) < record.Quantity) return Fail("This Fabric Is Already Used Again");

				var issue = await _context.FabricIssues.FindAsync(record.FabricIssueId.Value);
				if (issue!.IsApproved)
				{
					var supplier = await _context.Suppliers.FindAsync(issue.SupplierId);
					supplier!.OpeningBalance -= amount;
				}
			}
			else
			{
				var fabricSupplier = await _context.FabricSupplier.FindAsync(item!.FabricPurchase!.FabricSupplierId);
				fabricSupplier!.OpeningBalance += amount;
			}

			_context.FabricReturns.Remove(record);
			await _context.SaveChangesAsync();
			return Done("Return Deleted");
		}
	}
}