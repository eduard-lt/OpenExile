// AI searches use the same local catalogue, league, API switch and rate limits as price checks.
use crate::{trade, trade_api, App};
use serde::Deserialize;
use serde_json::{json, Value};
use tauri::{AppHandle, Manager};

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Market {
    item: String,
    #[serde(default)]
    mods: Vec<Modifier>,
    max_price: Option<f64>,
    currency: Option<String>,
    listing: Option<String>,
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct Modifier {
    text: String,
    min: Option<f64>,
    max: Option<f64>,
}

fn query(args: Market) -> Result<Value, String> {
    let index = trade::index();
    let item = args.item.trim();
    let mut name = None;
    let mut category = None;
    let base = if let Some((unique, base)) = index
        .uniques
        .iter()
        .find(|(n, _)| n.eq_ignore_ascii_case(item))
    {
        name = Some(unique.clone());
        base.clone()
    } else if let Some(base) = index.bases.iter().find(|b| b.eq_ignore_ascii_case(item)) {
        base.clone()
    } else {
        category = Some(trade::category_for(item).ok_or("Use an exact unique name, base type or plural item class such as Boots or Rings.")?.to_owned());
        String::new()
    };
    if args.mods.len() > 10 {
        return Err("Use at most ten modifiers.".into());
    }
    let mut stats = Vec::new();
    for m in args.mods {
        if matches!((m.min,m.max), (Some(a),Some(b)) if a>b) {
            return Err("Minimum exceeds maximum.".into());
        }
        let text = m.text.trim().to_ascii_lowercase();
        if text.is_empty() {
            return Err("Give a modifier text.".into());
        }
        let mut matches: Vec<_> = index
            .stats
            .iter()
            .filter(|((kind, line), _)| {
                kind == "explicit" && line.to_ascii_lowercase().contains(&text)
            })
            .collect();
        matches.sort_by_key(|((_, line), _)| (line.len(), line));
        if matches.is_empty() || (matches.len() > 1 && !matches[0].0 .1.eq_ignore_ascii_case(&text))
        {
            let options: Vec<_> = matches
                .iter()
                .take(8)
                .map(|((_, line), _)| line.as_str())
                .collect();
            return Err(format!(
                "Use an exact explicit modifier for {text}. Matches: {options:?}"
            ));
        }
        let ((kind, line), id) = matches[0];
        stats.push(trade::StatFilter {
            id: id.clone(),
            text: line.clone(),
            kind: kind.clone(),
            value: None,
            min: m.min,
            max: m.max,
            enabled: true,
        });
    }
    let listing = args.listing.unwrap_or_else(|| "available".into());
    if !trade::LISTING.contains(&listing.as_str()) {
        return Err("Unknown listing status.".into());
    }
    let mut q = trade::query(&trade::Search {
        unique: name.as_ref().map(|_| true),
        name,
        base,
        stats,
        skipped: 0,
        corrupted: false,
        filters: trade::Filters {
            any_base: category.is_some(),
            listing,
            ..Default::default()
        },
        info: trade::ItemInfo {
            category,
            ..Default::default()
        },
    });
    match (args.max_price, args.currency) {
        (Some(max), Some(currency))
            if max > 0.0
                && !currency.is_empty()
                && currency.chars().all(|c| c.is_ascii_lowercase() || c == '-') =>
        {
            q["query"]["filters"]["trade_filters"]["filters"]["price"] =
                json!({"option":currency,"max":max});
        }
        (None, None) => (),
        _ => {
            return Err(
                "Give a positive max_price and a currency such as divine or exalted together."
                    .into(),
            )
        }
    }
    Ok(q)
}

fn items(body: &str) -> Result<Vec<Value>, String> {
    let data: Value = serde_json::from_str(body).map_err(|e| e.to_string())?;
    let rows = data["result"].as_array().ok_or("Missing listings.")?;
    Ok(rows.iter().take(10).filter_map(|row|{
        let item=&row["item"];
        let price=&row["listing"]["price"];
        let mods:Vec<_>=["implicitMods","explicitMods","runeMods","enchantMods","fracturedMods","desecratedMods"].iter()
            .filter_map(|key|item[*key].as_array()).flatten().filter_map(Value::as_str).collect();
        Some(json!({"name":item["name"],"base":item["typeLine"],"mods":mods,
            "amount":price["amount"].as_f64()?,"currency":price["currency"].as_str()?,"corrupted":item["corrupted"]==true}))
    }).collect())
}

#[tauri::command]
pub async fn mcp_market(handle: AppHandle, args: Market, approved: bool) -> Result<Value, String> {
    let q = query(args)?;
    let settings = handle.state::<App>().settings.lock().unwrap().clone();
    let trade = settings.trade;
    let league = match trade.league.trim() {
        "" => "Standard",
        l => l,
    }
    .to_owned();
    let mut result =
        json!({"league":league,"url":trade::link(&league,&q),"live_available":trade.use_api});
    if !approved || !trade.use_api || !settings.ai.mcp {
        return Ok(result);
    }
    tauri::async_runtime::spawn_blocking(move || {
        let run=|| -> Result<Value,String>{
            let found=trade_api::search(&league,&q)?;
            let ids=&found.result[..found.result.len().min(10)];
            let listings=if ids.is_empty(){vec![]} else {items(&trade_api::fetch_body(&found.id,ids)?)?};
            Ok(json!({"league":league,"url":trade::result_page(&league,&found.id),"total":found.total,"listings":listings}))
        };
        run().unwrap_or_else(|e|{result["error"]=json!(e);result})
    }).await.map_err(|e|e.to_string())
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn market_filters() {
        let make = |args| query(serde_json::from_value(args).unwrap());
        let q=make(json!({"item":"Boots","mods":[{"text":"# to maximum Life","min":80}],"max_price":2,"currency":"divine"})).unwrap();
        assert_eq!(
            q["query"]["filters"]["trade_filters"]["filters"]["price"]["max"],
            2.0
        );
        assert_eq!(q["query"]["stats"][0]["filters"][0]["value"]["min"], 80.0);
        assert_eq!(
            make(json!({"item":"Astramentis"})).unwrap()["query"]["type"],
            "Stellar Amulet"
        );
        assert!(make(json!({"item":"Boots","mods":[{"text":"life"}]})).is_err());
        assert!(make(json!({"item":"Boots","max_price":2})).is_err());
    }
    #[test]
    fn returns_mods_without_account() {
        let rows=items(r#"{"result":[{"listing":{"price":{"amount":1,"currency":"divine"},"account":{"name":"private"}},"item":{"explicitMods":["Life"]}}]}"#).unwrap();
        assert_eq!(rows[0]["mods"][0], "Life");
        assert!(!rows[0].to_string().contains("private"));
    }
}
