use soroban_sdk::{xdr::ToXdr, Address, Bytes, BytesN, Env};

use crate::types::Side;

const DOMAIN_TAG: &[u8] = b"usance.commit.v2";

#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub enum Key {
    Auction(u32),
    Slot(u32, u32),
}

// Binds network, contract, auction or calendar slot, owner and side so a sealed rate cannot be reused elsewhere.
pub fn commitment(
    e: &Env,
    key: Key,
    owner: &Address,
    side: Side,
    rate_tick: u32,
    salt: &BytesN<32>,
) -> BytesN<32> {
    let side_byte: u8 = match side {
        Side::Offer => 0,
        Side::Bid => 1,
    };
    let mut data = Bytes::from_slice(e, DOMAIN_TAG);
    data.append(&e.ledger().network_id().into());
    data.append(&e.current_contract_address().to_xdr(e));
    match key {
        Key::Auction(auction_id) => {
            data.push_back(0);
            data.extend_from_array(&auction_id.to_be_bytes());
        }
        Key::Slot(schedule_id, slot) => {
            data.push_back(1);
            data.extend_from_array(&schedule_id.to_be_bytes());
            data.extend_from_array(&slot.to_be_bytes());
        }
    }
    data.append(&owner.to_xdr(e));
    data.push_back(side_byte);
    data.extend_from_array(&rate_tick.to_be_bytes());
    data.append(&salt.clone().into());
    e.crypto().sha256(&data).to_bytes()
}
