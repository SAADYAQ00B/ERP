using backend.Data;
using backend.Models;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace backend.Controllers
{
[ApiController]
[Route("api/[controller]")]
	public class SaleController : ControllerBase
	{
		private readonly appDb _context;

		public SaleController(appDb context)
		{
			_context = context;
		}

		[HttpPost("POST")]
		public async Task<IActionResult> AddSale ([FromBody] SaleDto dto)
		{
		try{
			if(dto == null)
			{
					return BadRequest(new { message="Invalid Data" });
			}

			if(dto.PaymentType != "Cash" &&  dto.PaymentType != "Credit")
			{
			return BadRequest(new{message="Payment Type Must be Cash or Credit"});
			}

			if (dto.Items == null || dto.Items.Count == 0) 
			{
			return BadRequest(new { message = "At Least One Item Is Required" });
			}
			if(dto.Discount <0)
			{
			return BadRequest(new {message="Discount Cannot Be Negative"});
			}
				foreach (var item in dto.Items)
				{
					if (item.Quantity <= 0)
						return BadRequest(new { message = "Quantity Must Be Greater Than 0" });

					if (item.SaleRate < 0)
						return BadRequest(new { message = "Sale Rate Cannot Be Negative" });
				}
				if (dto.Items.GroupBy(i => i.FabricPurchaseItemId).Any(g => g.Count() > 1))
					return BadRequest(new { message = "Same Item Is Added More Than Once" });

				var ids = dto.Items.Select(i => i.FabricPurchaseItemId).ToList();

				var stockRows = await _context.FabricPurchaseItems
				 .Include(i => i.FabricPurchase)
				 .Where(i => ids.Contains(i.Id))
				 .ToListAsync();


				if (stockRows.Count != ids.Count)
					return BadRequest(new{message="One Or More Items Are Invalid"});

				var soldMap = await _context.SaleItems
				.Where(s => ids.Contains(s.FabricPurchaseItemId))
				.GroupBy(s => s.FabricPurchaseItemId)
				.Select(g => new { Id = g.Key, sold = g.Sum(x => x.Quantity) })
				.ToDictionaryAsync(x => x.Id, x=> x.sold);

				foreach (var item in dto.Items)
				{
					var row = stockRows.First(r => r.Id == item.FabricPurchaseItemId);
					var sold = soldMap.ContainsKey(row.Id) ? soldMap[row.Id] : 0;
					var available = row.Quantity - sold;

					if (item.Quantity > available)
						return BadRequest(new
						{
							message = $"Not Enough Stock For {row.FabricPurchase!.FabricName} {row.Colour}. Available: {available}"
						});
				}

				decimal subTotal = dto.Items.Sum(i => i.Quantity * i.SaleRate);

				if (dto.Discount > subTotal)
					return BadRequest(new { message = "Discount Cannot Be More Than Subtotal" });

				decimal total = subTotal - dto.Discount;

				string customerName;
				decimal paid;
				int? partyId = null;



				if (dto.PaymentType == "Credit")
				{
					if (!dto.PartyId.HasValue)
						return BadRequest(new { message = "Party Is Required For Credit Bill" });

					var party = await _context.Parties.FirstOrDefaultAsync(p => p.Id == dto.PartyId.Value);
					if (party == null)
						return BadRequest(new { message = "Valid Party Is Required" });

					if (dto.PaidAmount < 0 || dto.PaidAmount > total)
						return BadRequest(new { message = "Received Amount Must Be Between 0 And Total" });

					paid = dto.PaidAmount;
					customerName = party.Name;
					partyId = party.Id;

					
					party.OpeningBalance += (total - paid);
				}
				else
				{
					paid = total;
					customerName = string.IsNullOrWhiteSpace(dto.CustomerName)
						? "Walk-in Customer"
						: dto.CustomerName.Trim();
				}

				var sale = new Sale
				{
					PaymentType = dto.PaymentType,
					PartyId = partyId,
					CustomerName = customerName,
					SubTotal = subTotal,
					Discount = dto.Discount,
					TotalAmount = total,
					PaidAmount = paid,
					Date = DateTime.Now,
					Items = dto.Items.Select(i => new SaleItem
					{
						FabricPurchaseItemId = i.FabricPurchaseItemId,
						Quantity = i.Quantity,
						SaleRate = i.SaleRate,
						LineTotal = i.Quantity * i.SaleRate
					}).ToList()
				};

				_context.Sales.Add(sale);
				await _context.SaveChangesAsync();

				return Ok(new
				{
					message = "Bill Saved Successfully",
					id = sale.Id,
					billNo = $"INV-{sale.Id:D4}"
				});

			}
		catch(Exception)
		{
				return StatusCode(500, new { message = "Something Went Wrong" });
			}
		}


		[HttpGet("GET")]
		
		public async Task<IActionResult> GetAll(){
			try{
				var raw = await _context.Sales
				.AsNoTracking()
				.OrderByDescending(s => s.Id)
				.Select(s => new
				{
					s.Id,
					s.CustomerName,
					s.PaymentType,
					s.Date,
					s.SubTotal,
					s.Discount,
					s.TotalAmount,
					s.PaidAmount
				})
				.ToListAsync();

				var list = raw.Select(s => new
				{
					s.Id,
					BillNo = $"INV-{s.Id:D4}",
					s.CustomerName,
					s.PaymentType,
					s.Date,
					s.SubTotal,
					s.Discount,
					s.TotalAmount,
					s.PaidAmount
				}).ToList();

				return Ok(list);

			}
			catch (Exception)
			{
				return StatusCode(500, new { message = "Could Not Load Bills" });
			}

		}




		[HttpGet("{id:int}")]
		public async Task<IActionResult> GetById(int id)
		{
			try
			{
				var s = await _context.Sales
					.AsNoTracking()
					.Where(x => x.Id == id)
					.Select(x => new
					{
						x.Id,
						x.CustomerName,
						x.PaymentType,
						x.Date,
						x.SubTotal,
						x.Discount,
						x.TotalAmount,
						x.PaidAmount,
						x.PartyId,
						Items = x.Items.Select(i => new
						{
							FabricName = i.FabricPurchaseItem!.FabricPurchase!.FabricName,
							Colour = i.FabricPurchaseItem.Colour,
							Unit = i.FabricPurchaseItem.FabricPurchase.Uom!.um,
							i.FabricPurchaseItemId,
							Available = i.FabricPurchaseItem!.Quantity
								- (_context.SaleItems
								.Where(z => z.FabricPurchaseItemId == i.FabricPurchaseItemId)
								.Sum(z => (decimal?)z.Quantity) ?? 0)
							+ i.Quantity,
							i.Quantity,
							i.SaleRate,
							i.LineTotal
						}).ToList()
					})
					.FirstOrDefaultAsync();

				if (s == null)
					return NotFound(new { message = "Bill Not Found" });

				return Ok(new
				{
					s.Id,
					BillNo = $"INV-{s.Id:D4}",
					s.CustomerName,
					s.PaymentType,
					s.Date,
					s.SubTotal,
					s.Discount,
					s.TotalAmount,
					s.PaidAmount,
					s.PartyId,
					s.Items
				});
			}
			catch (Exception)
			{
				return StatusCode(500, new { message = "Could Not Load Bill" });
			}
		}


		[HttpDelete("Delete/{id}")]
		public async Task<IActionResult> DeleteSale(int id)
		{
			try{
				var sale = await _context.Sales
				.Include(s => s.Items)
				.FirstOrDefaultAsync(s => s.Id == id);

				if(sale == null)
				{
					return BadRequest(new { message = "Bill Not Found" });
				}
				if(sale.PartyId.HasValue)
				{
					var party = await _context.Parties
					.FirstOrDefaultAsync(p => p.Id == sale.PartyId.Value);	

					if(party != null)
					{
						party.OpeningBalance -= (sale.TotalAmount - sale.PaidAmount);
					}
				}
				_context.RemoveRange(sale.Items);
				_context.Sales.Remove(sale);
				await _context.SaveChangesAsync();

				return Ok(new { message = "Bill Deleted Successfully" });
			}
			catch (Exception)
			{
				return StatusCode(500, new { message = "Could Not Delete Bill" });
			}
		}


		[HttpPut("Edit/{id}")]
		public async Task<IActionResult> EditSale(int id, [FromBody] SaleDto dto)
		{
			try
			{
			
				if (dto == null)
					return BadRequest(new { message = "Invalid Data" });

				if (dto.PaymentType != "Cash" && dto.PaymentType != "Credit")
					return BadRequest(new { message = "Payment Type Must Be Cash or Credit" });

				if (dto.Items == null || dto.Items.Count == 0)
					return BadRequest(new { message = "At Least One Item Is Required" });

				if (dto.Discount < 0)
					return BadRequest(new { message = "Discount Cannot Be Negative" });

				foreach (var item in dto.Items)
				{
					if (item.Quantity <= 0)
						return BadRequest(new { message = "Quantity Must Be Greater Than 0" });
					if (item.SaleRate < 0)
						return BadRequest(new { message = "Sale Rate Cannot Be Negative" });
				}

				if (dto.Items.GroupBy(i => i.FabricPurchaseItemId).Any(g => g.Count() > 1))
					return BadRequest(new { message = "Same Item Is Added More Than Once" });

				// ---------- NAYA 1: purana bill load ----------
				var sale = await _context.Sales
					.Include(s => s.Items)
					.FirstOrDefaultAsync(s => s.Id == id);

				if (sale == null)
					return NotFound(new { message = "Bill Not Found" });

				// ---------- Stock check ----------
				var ids = dto.Items.Select(i => i.FabricPurchaseItemId).ToList();

				var stockRows = await _context.FabricPurchaseItems
					.Include(i => i.FabricPurchase)
					.Where(i => ids.Contains(i.Id))
					.ToListAsync();

				if (stockRows.Count != ids.Count)
					return BadRequest(new { message = "One Or More Items Are Invalid" });

				// ---------- NAYA 2: apni purani rows bahar (s.SaleId != id) ----------
				var soldMap = await _context.SaleItems
					.Where(s => ids.Contains(s.FabricPurchaseItemId) && s.SaleId != id)
					.GroupBy(s => s.FabricPurchaseItemId)
					.Select(g => new { Id = g.Key, sold = g.Sum(x => x.Quantity) })
					.ToDictionaryAsync(x => x.Id, x => x.sold);

				foreach (var item in dto.Items)
				{
					var row = stockRows.First(r => r.Id == item.FabricPurchaseItemId);
					var sold = soldMap.ContainsKey(row.Id) ? soldMap[row.Id] : 0;
					var available = row.Quantity - sold;

					if (item.Quantity > available)
						return BadRequest(new
						{
							message = $"Not Enough Stock For {row.FabricPurchase!.FabricName} {row.Colour}. Available: {available}"
						});
				}

				// ---------- Totals ----------
				decimal subTotal = dto.Items.Sum(i => i.Quantity * i.SaleRate);

				if (dto.Discount > subTotal)
					return BadRequest(new { message = "Discount Cannot Be More Than Subtotal" });

				decimal total = subTotal - dto.Discount;

				// ---------- NAYA 3a: purana udhaar wapas (header badalne SE PEHLE) ----------
				if (sale.PartyId.HasValue)
				{
					var oldParty = await _context.Parties
						.FirstOrDefaultAsync(p => p.Id == sale.PartyId.Value);

					if (oldParty != null)
						oldParty.OpeningBalance -= (sale.TotalAmount - sale.PaidAmount);
				}

				// ---------- NAYA 3b: naya cash / credit ----------
				string customerName;
				decimal paid;
				int? partyId = null;

				if (dto.PaymentType == "Credit")
				{
					if (!dto.PartyId.HasValue)
						return BadRequest(new { message = "Party Is Required For Credit Bill" });

					var party = await _context.Parties
						.FirstOrDefaultAsync(p => p.Id == dto.PartyId.Value);

					if (party == null)
						return BadRequest(new { message = "Valid Party Is Required" });

					if (dto.PaidAmount < 0 || dto.PaidAmount > total)
						return BadRequest(new { message = "Received Amount Must Be Between 0 And Total" });

					paid = dto.PaidAmount;
					customerName = party.Name;
					partyId = party.Id;

					party.OpeningBalance += (total - paid);
				}
				else
				{
					paid = total;
					customerName = string.IsNullOrWhiteSpace(dto.CustomerName)
						? "Walk-in Customer"
						: dto.CustomerName.Trim();
				}

				// ---------- NAYA 4: header badlo, rows replace ----------
				sale.PaymentType = dto.PaymentType;
				sale.PartyId = partyId;
				sale.CustomerName = customerName;
				sale.SubTotal = subTotal;
				sale.Discount = dto.Discount;
				sale.TotalAmount = total;
				sale.PaidAmount = paid;
				// sale.Date ko nahi chhedna

				_context.RemoveRange(sale.Items);
				sale.Items = dto.Items.Select(i => new SaleItem
				{
					FabricPurchaseItemId = i.FabricPurchaseItemId,
					Quantity = i.Quantity,
					SaleRate = i.SaleRate,
					LineTotal = i.Quantity * i.SaleRate
				}).ToList();

				await _context.SaveChangesAsync();

				return Ok(new
				{
					message = "Bill Updated Successfully",
					id = sale.Id,
					billNo = $"INV-{sale.Id:D4}"
				});
			}
			catch (Exception)
			{
				return StatusCode(500, new { message = "Something Went Wrong" });
			}
		}
	}
}
